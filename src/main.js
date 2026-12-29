import * as THREE from "three";

const canvas = document.querySelector("#world");
const loading = document.querySelector("#loading");
const progress = document.querySelector("#loading-progress");
const label = document.querySelector("#loading-label");
const menu = document.querySelector(".menu-layout");
const hud = document.querySelector("#drive-hud");
const pauseLayer = document.querySelector("#pause-layer");
const speedReadout = document.querySelector("#speed-value");
const gearReadout = document.querySelector("#gear-value");
const clock = new THREE.Clock();

let renderer, scene, camera, car, wheels = [], frontWheels = [], roadGroup;
const trafficCars = [];
let driving = false, paused = false, speed = 0, distance = 0;
let steering = 0, steerInput = 0, throttle = false, braking = false;
let cameraInitialized = false;
const cameraOffset = new THREE.Vector3(0,3.9,8.2);
const cameraAimOffset = new THREE.Vector3(0,1.05,-7.5);
const cameraGoal = new THREE.Vector3();
const cameraAimGoal = new THREE.Vector3();
let cameraTarget = new THREE.Vector3();
const keys = Object.create(null);
const MAX_SPEED = 240;
const materials = {};

function mat(color, roughness=.55, metalness=.12) {
  const key = color + ":" + roughness + ":" + metalness;
  if (!materials[key]) materials[key] = new THREE.MeshStandardMaterial({color,roughness,metalness});
  return materials[key];
}
function box(parent, size, position, material, rotation) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}
function buildCar() {
  const group = new THREE.Group();
  const blue = mat(0x087fae,.25,.72);
  const dark = mat(0x101923,.22,.48);
  const glass = new THREE.MeshPhysicalMaterial({color:0x65cce4,metalness:.45,roughness:.12,transparent:true,opacity:.48});
  // Original coupe silhouette, inspired by modern Japanese sports cars.
  const lower = box(group,[2.02,.43,4.35],[0,.67,0],blue);
  const hood = box(group,[1.9,.22,1.25],[0,.91,-1.38],blue);
  const rear = box(group,[1.92,.3,1.05],[0,.87,1.52],blue);
  const cabin = box(group,[1.53,.68,1.92],[0,1.17,.03],dark);
  const roof = box(group,[1.36,.12,1.15],[0,1.55,.05],blue);
  const wind = box(group,[1.48,.48,.08],[0,1.22,-.91],glass,[.42,0,0]);
  const backGlass = box(group,[1.45,.42,.08],[0,1.21,.94],glass,[-.42,0,0]);
  for (const x of [-.76,.76]) {
    box(group,[.08,.44,1.55],[x,1.2,.02],blue);
    box(group,[.12,.12,.12],[x*1.1,.96,-2.04],mat(0xb9efff,.18,.25));
    box(group,[.12,.12,.12],[x*1.1,.92,2.12],mat(0xff293e,.22,.1));
  }
  box(group,[2.05,.09,.18],[0,1.02,2.16],mat(0x071018,.35,.3));
  box(group,[1.65,.08,.28],[0,1.34,1.88],mat(0x080d14,.4,.3));
  const tireMat = mat(0x090c10,.92,0);
  const rimMat = mat(0x9baab6,.25,.8);
  for (const x of [-1.02,1.02]) for (const z of [-1.38,1.38]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.24,18),tireMat);
    tire.rotation.z=Math.PI/2;tire.position.set(x,.42,z);group.add(tire);wheels.push(tire);
    if(z<0)frontWheels.push(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.25,12),rimMat);
    rim.rotation.z=Math.PI/2;rim.position.set(x*1.005,.42,z);group.add(rim);
  }
  group.position.set(0,0,0);
  return group;
}
function addRoad() {
  roadGroup = new THREE.Group();
  scene.add(roadGroup);
  const asphalt=mat(0x202832,.94,0), ground=mat(0x14251f,1,0), rail=mat(0x778b99,.38,.7);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(13,2200),asphalt);
  road.rotation.x=-Math.PI/2;road.position.set(0,-.07,-1000);roadGroup.add(road);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(240,2200),ground);
  grass.rotation.x=-Math.PI/2;grass.position.set(0,-.16,-1000);roadGroup.add(grass);
  const lineMat = new THREE.MeshBasicMaterial({color:0xe3e9e9});
  const yellow = new THREE.MeshBasicMaterial({color:0xf2c94c});
  for(let z=12;z>-2100;z-=12){
    for(const x of [-2.15,2.15]){
      const line=new THREE.Mesh(new THREE.BoxGeometry(.095,.018,5.5),lineMat);
      line.position.set(x,.005,z);roadGroup.add(line);
    }
  }
  for(const x of [-6.25,6.25]){
    const edge=new THREE.Mesh(new THREE.BoxGeometry(.12,.02,2200),yellow);
    edge.position.set(x,.005,-1000);roadGroup.add(edge);
    const barrier=box(roadGroup,[.18,.62,2200],[x,.28,-1000],rail);
    for(let z=0;z>-2100;z-=24) box(roadGroup,[.22,.24,.22],[x,.02,z],rail);
  }
  const buildingMats=[0x263b4b,0x1d3040,0x314657,0x263342].map(c=>mat(c,.82,.12));
  const treeMat=mat(0x1d4937,.9,0), trunkMat=mat(0x584632,.95,0);
  for(let i=0;i<110;i++){
    const z=-i*19-15;
    for(const side of [-1,1]){
      const x=side*(11+Math.random()*16);
      if(i%3===0){
        const h=8+Math.random()*24,w=5+Math.random()*7;
        const building=box(roadGroup,[w,h,8+Math.random()*8],[x,h/2-.1,z],buildingMats[i%4]);
        if(i%6===0){
          const windows=new THREE.Mesh(new THREE.BoxGeometry(w*.72,h*.55,.035),new THREE.MeshBasicMaterial({color:0x284f68}));
          windows.position.set(x,h*.52,z+4.02);roadGroup.add(windows);
        }
      } else {
        const trunk=box(roadGroup,[.28,1.7,.28],[x,.75,z],trunkMat);
        const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.35,1),treeMat);
        crown.position.set(x,2.5,z);roadGroup.add(crown);
      }
    }
  }
  // Distant mountain silhouettes.
  const hillMat=mat(0x253a3d,1,0);
  for(let i=0;i<24;i++){
    const hill=new THREE.Mesh(new THREE.ConeGeometry(12+Math.random()*18,18+Math.random()*28,5),hillMat);
    hill.position.set((i%2?1:-1)*(35+Math.random()*55),5,-i*85-40);
    roadGroup.add(hill);
  }
}
function addTraffic() {
  const colors=[0xb8c5ce,0x9d3541,0x263f70,0x8c927d,0xd3a34a];
  for(let i=0;i<9;i++){
    const vehicle=new THREE.Group();
    box(vehicle,[1.75,.58,3.5],[0,.65,0],mat(colors[i%colors.length],.35,.4));
    box(vehicle,[1.35,.55,1.55],[0,1.15,-.05],mat(0x172733,.22,.35));
    for(const x of [-.9,.9])for(const z of [-1.1,1.1]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.16,12),mat(0x080b0f,.9,0));
      wheel.rotation.z=Math.PI/2;wheel.position.set(x,.32,z);vehicle.add(wheel);
    }
    vehicle.position.set([-4.25,0,4.25][i%3],0,-65-i*85);
    scene.add(vehicle);
    trafficCars.push(vehicle);
  }
}
function init() {
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9bb4c5);
  scene.fog=new THREE.Fog(0x9bb4c5,100,470);
  camera=new THREE.PerspectiveCamera(56,innerWidth/innerHeight,.1,2600);
  camera.position.set(0,5.5,10);
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
  renderer.setSize(innerWidth,innerHeight);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  scene.add(new THREE.HemisphereLight(0xd8efff,0x344238,2.1));
  const sun=new THREE.DirectionalLight(0xffedcf,2.5);
  sun.position.set(-30,55,35);scene.add(sun);
  addRoad();
  car=buildCar();scene.add(car);
  addTraffic();
  const glow=new THREE.PointLight(0x42c9f2,12,18);glow.position.set(0,3,4);scene.add(glow);
  window.addEventListener("resize",resize);
  animate();
}
function resize(){
  if(!renderer)return;
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
}
function startDrive(){
  driving=true;paused=false;speed=0;distance=0;
  // Enter immersive browser fullscreen from this user tap when supported.
  if(!document.fullscreenElement && document.documentElement.requestFullscreen){
    document.documentElement.requestFullscreen({navigationUI:"hide"}).then(()=>{
      if(screen.orientation?.lock) screen.orientation.lock("landscape").catch(()=>{});
    }).catch(()=>{});
  }
  car.position.set(0,0,0);car.rotation.set(0,0,0);
  roadGroup.position.set(0,0,0);
  trafficCars.forEach((vehicle,i)=>{vehicle.position.set([-4.25,0,4.25][i%3],0,-65-i*85)});
  camera.position.set(0,4.0,8.2);
  cameraTarget.set(0,1.05,-7.5);
  cameraInitialized = false;
  document.body.classList.add("driving");
  menu.classList.add("menu-hidden");
  hud.classList.remove("hidden");
  pauseLayer.classList.add("hidden");
  document.querySelector(".topbar").classList.add("menu-hidden");
  document.querySelector(".bottom-bar").classList.add("menu-hidden");
}
function returnToMenu(){
  driving=false;paused=false;speed=0;
  document.body.classList.remove("driving");
  menu.classList.remove("menu-hidden");
  hud.classList.add("hidden");
  pauseLayer.classList.add("hidden");
  document.querySelector(".topbar").classList.remove("menu-hidden");
  document.querySelector(".bottom-bar").classList.remove("menu-hidden");
}
function setPaused(value){
  paused=value;
  pauseLayer.classList.toggle("hidden",!paused);
}
function update(dt){
  if(!driving||paused)return;
  const accel=throttle||keys.ArrowUp||keys.KeyW;
  const brake=braking||keys.ArrowDown||keys.KeyS;
  if(accel)speed=Math.min(MAX_SPEED,speed+92*dt);
  else speed=Math.max(0,speed-10*dt);
  if(brake)speed=Math.max(0,speed-145*dt);
  const left=keys.ArrowLeft||keys.KeyA;
  const right=keys.ArrowRight||keys.KeyD;
  const target=(left?-1:0)+(right?1:0)+steerInput;
  const velocity=speed/3.6;
  // Electric power steering: slow the steering wheel response as speed rises.
  const steeringResponse=4.2/(1+velocity/65)+1.6;
  steering=THREE.MathUtils.damp(steering,THREE.MathUtils.clamp(target,-1,1),steeringResponse,dt);
  // Bicycle-model steering with a strict yaw-rate limit prevents twitchy lane changes at speed.
  const move=velocity*dt;
  const maxSteerAngle=0.42/(1+speed/35)+0.02;
  const steeringAngle=-steering*maxSteerAngle;
  const wheelbase=2.7;
  const rawYawRate=velocity*Math.tan(steeringAngle)/wheelbase;
  const maxYawRate=0.95/(1+velocity/22)+0.12;
  const yawRate=THREE.MathUtils.clamp(rawYawRate,-maxYawRate,maxYawRate);
  car.rotation.y+=yawRate*dt;
  // Keep the car near the camera while moving the road and traffic opposite its heading.
  const heading=car.rotation.y;
  const worldShiftX=Math.sin(heading)*move;
  const worldShiftZ=Math.cos(heading)*move;
  distance+=move;
  roadGroup.position.x+=worldShiftX;
  roadGroup.position.z=distance%2200;
  for(let i=0;i<trafficCars.length;i++){
    const vehicle=trafficCars[i];
    vehicle.position.x+=worldShiftX;
    vehicle.position.z+=worldShiftZ*.92;
    if(vehicle.position.z>18){
      vehicle.position.z=-520-(i*48);
      vehicle.position.x=roadGroup.position.x+[-4.25,0,4.25][(i+Math.floor(distance/520))%3];
    }
  }
  // Front tyres visibly follow the steering input; all tyres rotate with road speed.
  frontWheels.forEach(w=>{w.rotation.y=steeringAngle;});
  wheels.forEach(w=>w.rotation.x-=move*1.7);
  // Follow from behind the car in its local direction; time-based damping keeps it stable at 30–120 FPS.
  cameraGoal.copy(cameraOffset).applyQuaternion(car.quaternion).add(car.position);
  cameraAimGoal.copy(cameraAimOffset).applyQuaternion(car.quaternion).add(car.position);
  if(!cameraInitialized){camera.position.copy(cameraGoal);cameraTarget.copy(cameraAimGoal);cameraInitialized=true;}
  else {
    const cameraAlpha=1-Math.exp(-5.5*dt);
    const aimAlpha=1-Math.exp(-8.0*dt);
    camera.position.lerp(cameraGoal,cameraAlpha);
    cameraTarget.lerp(cameraAimGoal,aimAlpha);
  }
  camera.lookAt(cameraTarget);
  speedReadout.textContent=String(Math.round(speed));
  gearReadout.textContent=speed<1?"N":speed<35?"1":speed<75?"2":speed<120?"3":speed<170?"4":"5";
  const km=Math.floor(distance/1000);
  document.querySelector("#distance-value").textContent=km+"."+Math.floor((distance%1000)/100)+" KM";
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  try { update(dt); } catch(error) { console.error('Driving update failed:',error); }
  if(!driving){
    const t=clock.elapsedTime;
    camera.position.x=8+Math.sin(t*.12)*.45;
    camera.position.y=6;camera.position.z=12;
    camera.lookAt(0,0,-8);
  }
  renderer.render(scene,camera);
}
function bindHold(id,onDown,onUp){
  const el=document.getElementById(id);
  // Activate immediately; pointer capture is best-effort on mobile browsers.
  el.addEventListener("pointerdown",e=>{
    e.preventDefault();
    onDown();
    try{el.setPointerCapture(e.pointerId);}catch(_){}
  },{passive:false});
  const release=e=>{if(e)e.preventDefault();onUp()};
  el.addEventListener("pointerup",release);
  el.addEventListener("pointercancel",release);
  el.addEventListener("lostpointercapture",()=>onUp());
  el.addEventListener("contextmenu",e=>e.preventDefault());
}
try{
  init();
  let n=0;
  const timer=setInterval(()=>{
    n=Math.min(100,n+12);progress.style.width=n+"%";
    label.textContent="INITIALIZING EXPERIENCE · "+n+"%";
    if(n>=100){clearInterval(timer);setTimeout(()=>loading.classList.add("done"),250)}
  },75);
}catch(error){
  console.error("3D initialization failed:",error);
  label.textContent="3D GRAPHICS UNAVAILABLE — PLEASE RELOAD";
}
document.querySelector("#play-button").addEventListener("click",startDrive);
document.querySelectorAll("[data-panel]").forEach(button=>button.addEventListener("click",()=>showNotice(button.dataset.panel.toUpperCase(),button.dataset.panel==="garage"?"The 3D garage and vehicle selection are planned for a later milestone.":"Graphics, sound and detailed settings will arrive in later milestones.")));
function showNotice(title,copy){
  document.querySelector("#notice-title").textContent=title;
  document.querySelector("#notice-copy").textContent=copy;
  document.querySelector("#notice").classList.remove("hidden");
}
document.querySelector("#close-notice").addEventListener("click",()=>document.querySelector("#notice").classList.add("hidden"));
document.querySelector("#notice").addEventListener("click",e=>{if(e.target.id==="notice")e.currentTarget.classList.add("hidden")});
bindHold("steer-left",()=>steerInput=-1,()=>steerInput=0);
bindHold("steer-right",()=>steerInput=1,()=>steerInput=0);
bindHold("accelerator",()=>throttle=true,()=>throttle=false);
bindHold("brake",()=>braking=true,()=>braking=false);
document.querySelector("#pause-button").addEventListener("click",()=>setPaused(true));
document.querySelector("#resume-button").addEventListener("click",()=>setPaused(false));
document.querySelector("#restart-button").addEventListener("click",startDrive);
document.querySelector("#menu-button").addEventListener("click",returnToMenu);
window.addEventListener("keydown",e=>{
  keys[e.code]=true;
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code))e.preventDefault();
  if(e.code==="Escape"&&driving)setPaused(!paused);
});
window.addEventListener("keyup",e=>{keys[e.code]=false});
window.addEventListener("blur",()=>{throttle=false;braking=false;steerInput=0;Object.keys(keys).forEach(k=>keys[k]=false)});
if("serviceWorker" in navigator){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Offline setup unavailable:",err)));
}
