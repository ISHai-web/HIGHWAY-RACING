import * as THREE from "three";

const canvas = document.querySelector("#world");
const loading = document.querySelector("#loading");
const progress = document.querySelector("#loading-progress");
const label = document.querySelector("#loading-label");

let renderer, scene, camera, car;
const clock = new THREE.Clock();

function makeMaterial(color, roughness=.55, metalness=.15) {
  return new THREE.MeshStandardMaterial({color,roughness,metalness});
}
function buildCar() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.05,.48,4.25),makeMaterial(0x168fb8,.28,.72));
  body.position.y=.72; group.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55,.68,1.9),makeMaterial(0x101c2a,.2,.45));
  cabin.position.set(0,1.25,-.15); group.add(cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.57,.43,1.75),new THREE.MeshStandardMaterial({color:0x6bcde5,metalness:.45,roughness:.12,transparent:true,opacity:.42}));
  glass.position.set(0,1.32,-.15); group.add(glass);
  const wheelMat=makeMaterial(0x080b10,.9,0);
  for(const x of [-1.04,1.04]) for(const z of [-1.35,1.35]){
    const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.24,20),wheelMat);
    wheel.rotation.z=Math.PI/2;wheel.position.set(x,.43,z);group.add(wheel);
  }
  const lightMat=new THREE.MeshBasicMaterial({color:0x9defff});
  for(const x of [-.68,.68]){const lamp=new THREE.Mesh(new THREE.BoxGeometry(.35,.12,.04),lightMat);lamp.position.set(x,.78,2.14);group.add(lamp)}
  group.position.set(2,.05,1);return group;
}
function init() {
  scene=new THREE.Scene();scene.background=new THREE.Color(0x101b29);scene.fog=new THREE.Fog(0x101b29,24,115);
  camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,220);
  camera.position.set(8,6,12);camera.lookAt(0,0,-8);
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene.add(new THREE.HemisphereLight(0xb9eaff,0x18202a,2));
  const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-8,14,8);scene.add(sun);
  const road=new THREE.Mesh(new THREE.PlaneGeometry(13,180),makeMaterial(0x202a35,.92,0));road.rotation.x=-Math.PI/2;road.position.set(0,-.04,-55);scene.add(road);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(160,200),makeMaterial(0x101a20,1,0));ground.rotation.x=-Math.PI/2;ground.position.set(0,-.12,-55);scene.add(ground);
  const lineMat=new THREE.MeshBasicMaterial({color:0xb8c5ce});
  for(let z=8;z>-125;z-=9){for(const x of [-2.15,2.15]){const line=new THREE.Mesh(new THREE.BoxGeometry(.09,.018,4.2),lineMat);line.position.set(x,.0,z);scene.add(line)}}
  const railMat=makeMaterial(0x667b8c,.35,.7);
  for(const x of [-6.5,6.5]){const rail=new THREE.Mesh(new THREE.BoxGeometry(.18,.65,180),railMat);rail.position.set(x,.25,-55);scene.add(rail)}
  const buildingMat=[0x243646,0x1b2a39,0x2b3c4d,0x344554].map(c=>makeMaterial(c,.8,.12));
  for(let i=0;i<34;i++){for(const side of [-1,1]){const h=5+Math.random()*19,w=3+Math.random()*5;const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,5+Math.random()*7),buildingMat[i%4]);b.position.set(side*(11+Math.random()*13),h/2,-i*5-8);scene.add(b)}}
  car=buildCar();scene.add(car);
  const glow=new THREE.PointLight(0x28bce8,16,22);glow.position.set(1,3,3);scene.add(glow);
  window.addEventListener("resize",resize);
  animate();
}
function resize(){if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))}
function animate(){requestAnimationFrame(animate);const t=clock.getElapsedTime();if(car){car.rotation.y=Math.sin(t*.25)*.045;car.position.y=.05+Math.sin(t*1.3)*.018}camera.position.x=8+Math.sin(t*.12)*.45;camera.lookAt(0,0,-8);renderer.render(scene,camera)}
try{
  init();
  let n=0;const timer=setInterval(()=>{n=Math.min(100,n+12);progress.style.width=n+"%";label.textContent="INITIALIZING EXPERIENCE · "+n+"%";if(n>=100){clearInterval(timer);setTimeout(()=>loading.classList.add("done"),250)}},75);
}catch(error){console.error("3D initialization failed:",error);label.textContent="3D GRAPHICS UNAVAILABLE — PLEASE RELOAD"}
document.querySelector("#play-button").addEventListener("click",()=>showNotice("FREE DRIVE","The first playable driving build is the next milestone. The city and highway maps, Toyota starter car, traffic and touch controls are being added next."));
document.querySelectorAll("[data-panel]").forEach(button=>button.addEventListener("click",()=>showNotice(button.dataset.panel.toUpperCase(),button.dataset.panel==="garage"?"The 3D garage and vehicle selection are being built next.":"Graphics, sound, controls and gameplay settings will be added as the game systems arrive.")));
function showNotice(title,copy){document.querySelector("#notice-title").textContent=title;document.querySelector("#notice-copy").textContent=copy;document.querySelector("#notice").classList.remove("hidden")}
document.querySelector("#close-notice").addEventListener("click",()=>document.querySelector("#notice").classList.add("hidden"));
document.querySelector("#notice").addEventListener("click",e=>{if(e.target.id==="notice")e.currentTarget.classList.add("hidden")});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(err=>console.warn("Offline setup unavailable:",err)))}
