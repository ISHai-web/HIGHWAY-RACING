import * as THREE from "three";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/loaders/GLTFLoader.js";
import { VehiclePhysics } from "./vehicle-physics.js";
import { carFollowingAcceleration, laneChangeAdvantage, nextLaneChangeDelay } from "./traffic-ai.js";
import { ROAD_FEATURES, sampleRoadSurface } from "./road-surface.js";
import { GAME_SETTINGS } from "./game-settings.js";
import { createGarageShowroom, GARAGE_CARS } from "./garage.js";
import { createWeatherSystem } from "./environment.js";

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
const vehiclePhysics = new VehiclePhysics();

let renderer, scene, camera, car, wheels = [], frontWheels = [], wheelBaseY = [], roadGroup, carBody, sunLight, hemiLight, weatherSystem, headlampLights=[], roadSurfaceMaterial=null, cityWindowMaterial=null;
let selectedTime="day", selectedWeather="clear", headlampsOn=true, cockpitView=false, hornNodes=null;
const trafficCars = [];
let driving = false, paused = false, speed = 0, distance = 0;
let steering = 0, steerInput = 0, throttle = false, braking = false;
let cameraInitialized = false;
let activeMap = "highway";
let selectedMap = "highway";
let collisionCooldown = 0, collisionKick = 0, score = 0, closeOvertakes = 0, previousOvertakeDistance = 0, playerBrakeLights = [];
let engineAudio = null;
let garageMode=false, garageExperience=null, garageIndex=0, garageColor="#087fae";
let garageWallet=500000, garageOwned=[0], garageSelected=0;
try{const saved=JSON.parse(localStorage.getItem("hr-garage-v1")||"null");if(saved){garageWallet=Number.isFinite(saved.wallet)?saved.wallet:garageWallet;garageOwned=Array.isArray(saved.owned)?[...new Set([0,...saved.owned.filter(n=>Number.isInteger(n)&&n>=0&&n<10)])]:garageOwned;garageSelected=garageOwned.includes(saved.selected)?saved.selected:0;garageColor=typeof saved.color==="string"?saved.color:garageColor;}}catch(_){}
const cameraOffset = new THREE.Vector3(0,3.9,8.2);
const cameraAimOffset = new THREE.Vector3(0,1.05,-7.5);
const cameraGoal = new THREE.Vector3();
const cameraAimGoal = new THREE.Vector3();
let cameraTarget = new THREE.Vector3();
const keys = Object.create(null);
const MAX_SPEED = GAME_SETTINGS.speed.topSpeedKmh;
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
  const body = new THREE.Group(); group.add(body); carBody=body;
  const blue = mat(0x087fae,.25,.72);
  const dark = mat(0x101923,.22,.48);
  const glass = new THREE.MeshPhysicalMaterial({color:0x65cce4,metalness:.45,roughness:.12,transparent:true,opacity:.48});
  // Original coupe silhouette, inspired by modern Japanese sports cars.
  const lower = box(body,[2.02,.43,4.35],[0,.67,0],blue);
  for(const side of [-1,1]){const beam=new THREE.SpotLight(0xdff5ff,13,82,Math.PI/8,.55,1.3);beam.position.set(side*.62,.82,-2.08);beam.target.position.set(side*.62,.35,-42);group.add(beam,beam.target);headlampLights.push(beam);}
  const hood = box(body,[1.9,.22,1.25],[0,.91,-1.38],blue);
  const rear = box(body,[1.92,.3,1.05],[0,.87,1.52],blue);
  // Glazed greenhouse with a visible, modeled cockpit rather than a solid cabin block.
  for(const x of [-.7,.7]){box(body,[.075,.66,.09],[x,1.2,-.02],blue);box(body,[.075,.66,.09],[x,1.2,.92],blue);}
  box(body,[1.42,.12,1.72],[0,1.57,.03],blue);
  const dash=mat(0x101820,.48,.22);
  box(body,[1.34,.2,.38],[0,1.08,-.67],dash);
  box(body,[.42,.08,.18],[0,1.2,-.72],mat(0x182b38,.25,.45));
  for(const x of [-.38,.38]){
    const seat=box(body,[.48,.62,.52],[x,1.05,.38],mat(0x151b22,.82,.08));
    box(body,[.46,.13,.14],[x,1.37,.58],mat(0x252d36,.78,.05));
  }
  const wheelRim=new THREE.Mesh(new THREE.TorusGeometry(.19,.035,8,24),mat(0x111820,.35,.72));
  wheelRim.position.set(-.43,1.18,-.39);wheelRim.rotation.y=Math.PI/2;body.add(wheelRim);
  const steeringColumn=box(body,[.06,.06,.3],[-.43,1.12,-.22],mat(0x697985,.35,.65),[.28,0,0]);
  box(body,[.08,.08,.22],[0,1.09,-.88],mat(0x26343d,.4,.6));
  const roof = box(body,[1.36,.12,1.15],[0,1.55,.05],blue);
  const wind = box(body,[1.48,.48,.08],[0,1.22,-.91],glass,[.42,0,0]);
  const backGlass = box(body,[1.45,.42,.08],[0,1.21,.94],glass,[-.42,0,0]);
  // Mirrors, grille, splitters, vents and exhaust tips add readable exterior detail.
  for(const side of [-1,1]){
    box(body,[.2,.12,.3],[side*1.03,1.22,-.42],dark,[0,side*.12,0]);
    box(body,[.48,.09,.08],[side*.53,.48,-2.18],mat(0x101820,.35,.45));
    box(body,[.08,.08,.24],[side*.92,.78,-1.9],mat(0x9feeff,.18,.2,{emissive:0x7adfff,emissiveIntensity:.65}));
    box(body,[.07,.06,.28],[side*.96,.78,2.12],mat(0xffa33b,.22,.1,{emissive:0xff7b18,emissiveIntensity:.5}));
    const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.075,.09,.16,12),mat(0x707b82,.3,.85));exhaust.rotation.x=Math.PI/2;exhaust.position.set(side*.55,.43,2.2);body.add(exhaust);
  }
  for (const x of [-.76,.76]) {
    box(body,[.08,.44,1.55],[x,1.2,.02],blue);
    box(body,[.12,.12,.12],[x*1.1,.96,-2.04],mat(0xb9efff,.18,.25));
    playerBrakeLights.push(box(body,[.12,.12,.12],[x*1.1,.92,2.12],new THREE.MeshStandardMaterial({color:0x550000,emissive:0xff1010,emissiveIntensity:.05})));
  }
  box(body,[2.05,.09,.18],[0,1.02,2.16],mat(0x071018,.35,.3));
  box(body,[1.65,.08,.28],[0,1.34,1.88],mat(0x080d14,.4,.3));
  const tireMat = mat(0x090c10,.92,0);
  const rimMat = mat(0x9baab6,.25,.8);
  for (const x of [-1.02,1.02]) for (const z of [-1.38,1.38]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,.24,18),tireMat);
    tire.rotation.z=Math.PI/2;tire.position.set(x,.42,z);group.add(tire);wheels.push(tire);wheelBaseY.push(.42);
    if(z<0)frontWheels.push(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.25,12),rimMat);
    rim.rotation.z=Math.PI/2;rim.position.set(x*1.005,.42,z);group.add(rim);
  }
  group.position.set(0,0,0);
  body.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
  return group;
}
function addRoad() {
  const isCityMap = activeMap === "city";
  const skyColor = isCityMap ? 0x9bb4c5 : (activeMap==="mountain"?0x91a9b8:0x91aebe);
  scene.background = new THREE.Color(skyColor);
  scene.fog = new THREE.Fog(skyColor, isCityMap ? 85 : 145, isCityMap ? 420 : 620);
  roadGroup = new THREE.Group();
  scene.add(roadGroup);
  const asphalt=mat(0x202832,.94,0), ground=mat(isCityMap?0x26352d:0x182c25,1,0), rail=mat(0x778b99,.38,.7);
  roadSurfaceMaterial=asphalt;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(13,2200),asphalt);
  road.rotation.x=-Math.PI/2;road.position.set(0,-.07,-1000);road.receiveShadow=true;roadGroup.add(road);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(240,2200),ground);
  grass.rotation.x=-Math.PI/2;grass.position.set(0,-.16,-1000);grass.receiveShadow=true;roadGroup.add(grass);
  const lineMat = new THREE.MeshBasicMaterial({color:0xe3e9e9});
  const yellow = new THREE.MeshBasicMaterial({color:0xf2c94c});
  for(let z=12;z>-2100;z-=12){
    for(const x of [-3.25,3.25]){
      const line=new THREE.Mesh(new THREE.BoxGeometry(.095,.018,5.5),lineMat);
      line.position.set(x,.005,z);roadGroup.add(line);
    }
  }
  // Small asphalt repairs and low-profile bumps make the road surface readable.
  const repairMat=mat(0x171e24,.98,0), bumpMat=mat(0x3b444a,.9,0);
  for(const feature of ROAD_FEATURES){
    const patch=box(roadGroup,[2.9,.012,feature.width],[feature.laneX,-.057,-feature.distance],feature.type==="pothole"?repairMat:bumpMat);
    patch.receiveShadow=true;
    if(feature.type==="bump")box(roadGroup,[2.85,.025,.22],[feature.laneX,-.043,-feature.distance],bumpMat);
  }
  // Painted centre separation: two lanes in each direction, without a concrete divider.
  for(const x of [-.12,.12]){
    const centre=new THREE.Mesh(new THREE.BoxGeometry(.10,.02,2200),yellow);
    centre.position.set(x,.006,-1000);roadGroup.add(centre);
  }
  // Raised curbs and proper sidewalks make the road read as a real urban highway.
  const sidewalk=mat(0x777f83,.92,0),curb=mat(0xb8b8ad,.85,0);
  for(const side of [-1,1]){
    const edgeX=side*6.48;
    const edge=new THREE.Mesh(new THREE.BoxGeometry(.12,.025,2200),yellow);
    edge.position.set(edgeX,.012,-1000);roadGroup.add(edge);
    if(isCityMap){
      box(roadGroup,[.22,.18,2200],[side*6.62,.04,-1000],curb);
      const footpath=new THREE.Mesh(new THREE.PlaneGeometry(2.25,2200),sidewalk);
      footpath.rotation.x=-Math.PI/2;footpath.position.set(side*7.82,-.035,-1000);footpath.receiveShadow=true;roadGroup.add(footpath);
    }
    // Repeated street lamps add scale and depth along the route.
    for(let z=-18;z>-2100;z-=72){
      box(roadGroup,[.13,5.1,.13],[side*8.9,2.5,z],rail);
      box(roadGroup,[1.05,.12,.13],[side*8.42,5.0,z],rail);
      const lamp=new THREE.Mesh(new THREE.BoxGeometry(.42,.12,.32),new THREE.MeshStandardMaterial({color:0xfff0c2,emissive:0xffd88a,emissiveIntensity:.45}));
      lamp.position.set(side*8.0,4.92,z);roadGroup.add(lamp);
    }
  }
  const buildingMats=[0x263b4b,0x1d3040,0x314657,0x263342].map(c=>mat(c,.82,.12));
  const windowMat=new THREE.MeshStandardMaterial({color:0x8aa8b7,emissive:0x4b829e,emissiveIntensity:.35,roughness:.42});
  cityWindowMaterial=windowMat;
  const treeMat=mat(0x1d4937,.9,0), trunkMat=mat(0x584632,.95,0);
  for(let i=0;i<110;i++){
    const z=-i*19-15;
    for(const side of [-1,1]){
      if(!isCityMap) continue;
      const x=side*(10+Math.random()*9);
      if(i%2===0){
        const h=8+Math.random()*24,w=5+Math.random()*7;
        const building=box(roadGroup,[w,h,8+Math.random()*8],[x,h/2-.1,z],buildingMats[i%4]);
        const windows=new THREE.Mesh(new THREE.BoxGeometry(w*.76,h*.62,.04),windowMat);
        windows.position.set(x,h*.53,z+4.02);roadGroup.add(windows);
        if(i%4===0){
          const shopSign=box(roadGroup,[w*.7,.48,.12],[x,2.0,z+4.12],mat(i%8===0?0x1c9caa:0xc27b35,.48,.18));
          shopSign.position.y=2.0;
          for(let wx=-1;wx<=1;wx++)box(roadGroup,[.55,1.05,.06],[x+wx*w*.22,.85,z+4.1],mat(0x183746,.25,.25));
        }
      } else {
        const trunk=box(roadGroup,[.28,1.7,.28],[x,.75,z],trunkMat);
        const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.35,1),treeMat);
        crown.position.set(x,2.5,z);roadGroup.add(crown);
      }
    }
  }
  // Streetlights, reflective posts and readable roadside signs give the road
  // a stronger real-world scale and stop the scene feeling like an empty test strip.
  const poleMat=mat(0x53616a,.48,.62), signMat=mat(0x164b58,.55,.28);
  const lampMat=new THREE.MeshStandardMaterial({color:0xffe5a5,emissive:0xffc96b,emissiveIntensity:1.15});
  const reflectorMat=new THREE.MeshBasicMaterial({color:0xe8f4fa});
  for(let i=0;i<38;i++){
    const z=-i*56-24, side=i%2===0?-1:1, x=side*7.8;
    box(roadGroup,[.13,5.8,.13],[x,2.9,z],poleMat);
    box(roadGroup,[1.05,.12,.13],[x-side*.48,5.72,z],poleMat);
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.34,.1,.28),lampMat);
    lamp.position.set(x-side*.88,5.64,z);roadGroup.add(lamp);
    for(const offset of [-1.2,1.2]){
      const post=box(roadGroup,[.12,.72,.12],[side*6.9,.36,z+offset],poleMat);
      post.add(new THREE.Mesh(new THREE.BoxGeometry(.05,.28,.05),reflectorMat));
    }
    if(i%4===0){
      const signX=side*8.9;
      box(roadGroup,[.12,2.4,.12],[signX,1.2,z-8],poleMat);
      const sign=box(roadGroup,[1.9,1.05,.12],[signX-side*.35,2.45,z-8],signMat);
      box(roadGroup,[1.25,.08,.03],[signX-side*.35,2.55,z-7.92],reflectorMat);
      box(roadGroup,[.08,.48,.03],[signX-side*.35,2.25,z-7.92],reflectorMat);
    }
  }
  // Elevated city metro with a lightweight fallback and a genuine CC0 GLB replacement.
  if(isCityMap){
    const metroTrack=mat(0x343d45,.72,.55),metroRail=mat(0x9aa7ad,.32,.78),metroPillar=mat(0x59656d,.7,.45);
    box(roadGroup,[5.2,.55,2200],[17,6.25,-1000],metroTrack);
    for(const x of [15.2,18.8])box(roadGroup,[.16,.16,2200],[x,6.62,-1000],metroRail);
    for(let z=-24;z>-2150;z-=42){box(roadGroup,[.48,6.0,.5],[17,3.0,z],metroPillar);box(roadGroup,[5.8,.24,.65],[17,6.0,z],metroTrack);}
    const fallback=new THREE.Group();
    const silver=mat(0xb7c2c9,.3,.72),glass=mat(0x172d3b,.16,.48,{emissive:0x153044,emissiveIntensity:.28}),blue=mat(0x1688b5,.34,.58),dark=mat(0x18212a,.72,.25);
    for(let carIndex=0;carIndex<3;carIndex++){
      const carriage=new THREE.Group();
      box(carriage,[2.65,2.55,18.8],[0,0,0],silver);box(carriage,[2.68,.34,18.9],[0,.45,0],blue);box(carriage,[2.67,.9,17.9],[0,.72,0],glass);
      for(const side of [-1,1])for(let door=0;door<4;door++){const z=-7.2+door*4.8;box(carriage,[.035,1.8,1.12],[side*1.34,.05,z],silver);for(const wz of [z-1.25,z+1.25])box(carriage,[.035,.9,.95],[side*1.35,.45,wz],glass);}
      for(const z of [-6.5,6.5])for(const side of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.18,12),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(side*1.15,-1.35,z);carriage.add(wheel);}
      carriage.position.set(17,8.05,-280-carIndex*20);fallback.add(carriage);
    }
    roadGroup.add(fallback);
    new GLTFLoader().load("https://tevy.dev/models/metro-train-car/v1/lod2.glb",gltf=>{
      if(activeMap!=="city"||!roadGroup)return;
      const trainGroup=new THREE.Group();
      for(let n=0;n<3;n++){const train=gltf.scene.clone(true);train.scale.setScalar(.78);train.position.set(17,8.05,-280-n*20);train.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});trainGroup.add(train);}
      roadGroup.remove(fallback);roadGroup.add(trainGroup);
    },undefined,error=>console.warn("CC0 metro model unavailable; using built-in metro:",error));
  }
  // The city is enclosed by a denser skyline; the highway opens into hills and guardrails.
  const hillMat=mat(isCityMap?0x42565d:0x253a3d,1,0);
  if(!isCityMap){
    const barrierMat=mat(0x87939a,.55,.5);
    for(const side of [-1,1]){
      for(let z=-12;z>-2150;z-=8){
        box(roadGroup,[.16,.72,8],[side*7.05,.42,z],barrierMat);
        if(Math.abs(z)%32<8) box(roadGroup,[.2,.12,.18],[side*6.94,.86,z],reflectorMat);
      }
      for(let i=0;i<54;i++){
        const z=-i*39-25, x=side*(13+Math.random()*15);
        const trunk=box(roadGroup,[.35,2.2,.35],[x,1.0,z],trunkMat);
        const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(1.8+Math.random()*.8,1),treeMat);
        crown.position.set(x,3.2,z);roadGroup.add(crown);
      }
    }
  }
  if(activeMap==="mountain"){
    const ridgeMats=[0x354a50,0x526168,0x69777b,0x283b42].map(c=>mat(c,.96,0));
    const rockMat=mat(0x59666a,.98,0);
    for(let side of [-1,1]) for(let i=0;i<17;i++){
      const z=-i*125-35, x=side*(34+Math.random()*32), height=30+Math.random()*52, radius=25+Math.random()*24;
      const mountain=new THREE.Mesh(new THREE.ConeGeometry(radius,height,7,3),ridgeMats[i%ridgeMats.length]);mountain.position.set(x,height*.42,z);mountain.rotation.z=(Math.random()-.5)*.16;roadGroup.add(mountain);
      if(i%3===0){const snow=new THREE.Mesh(new THREE.ConeGeometry(radius*.22,height*.28,7),mat(0xd7e2e4,.9,0));snow.position.set(x,height*.78,z);roadGroup.add(snow);}
    }
    for(let side of [-1,1]) for(let i=0;i<100;i++){
      const x=side*(10+Math.random()*28),z=-Math.random()*2050;
      const trunk=box(roadGroup,[.22,1.5,.22],[x,.75,z],trunkMat);
      const pine=new THREE.Mesh(new THREE.ConeGeometry(.75+Math.random()*.8,3.2+Math.random()*2,7),treeMat);pine.position.set(x,2.4,z);roadGroup.add(pine);
      if(i%4===0){const boulder=new THREE.Mesh(new THREE.DodecahedronGeometry(.7+Math.random()*1.5,0),rockMat);boulder.position.set(x+side*1.6,.45,z+2);roadGroup.add(boulder);}
    }
  }
  for(let i=0;i<(isCityMap?10:24);i++){
    const hill=new THREE.Mesh(new THREE.ConeGeometry(12+Math.random()*18,18+Math.random()*28,5),hillMat);
    hill.position.set((i%2?1:-1)*(isCityMap?95:35+Math.random()*55),5,-i*(isCityMap?190:85)-40);
    roadGroup.add(hill);
  }
  // Keep one full extra environment segment ahead so the road never runs out
  // after the player has driven the first 2.2 km. The duplicated scenery is
  // offset by exactly one loop and lines up when the world segment wraps.
  const nextSegment=new THREE.Group();
  for(const child of [...roadGroup.children]){
    const copy=child.clone(true);
    copy.position.z-=2200;
    nextSegment.add(copy);
  }
  roadGroup.add(nextSegment);
}
function addTraffic() {
  const colors=[0xb8c5ce,0x9d3541,0x263f70,0x8c927d,0xd3a34a,0x344b4c,0xc6c2b8];
  const laneX=[-4.875,-1.625,1.625,4.875];
  for(let i=0;i<12;i++){
    const vehicle=new THREE.Group();
    const bodyMat=mat(colors[i%colors.length],.35,.4);
    box(vehicle,[1.75,.58,3.5],[0,.65,0],bodyMat);
    box(vehicle,[1.35,.55,1.55],[0,1.15,-.05],mat(0x172733,.22,.35));
    for(const x of [-.9,.9])for(const z of [-1.1,1.1]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.29,.29,.16,12),mat(0x080b0f,.9,0));
      wheel.rotation.z=Math.PI/2;wheel.position.set(x,.32,z);vehicle.add(wheel);
    }
    const brakeLights=[];
    const indicatorLights=[];
    const brakeMaterial=new THREE.MeshStandardMaterial({color:0x550000,emissive:0xff1010,emissiveIntensity:.08});
    const indicatorMaterial=new THREE.MeshStandardMaterial({color:0x664000,emissive:0xffa000,emissiveIntensity:.05});
    for(const x of [-.62,.62]){
      brakeLights.push(box(vehicle,[.28,.1,.035],[x,.86,1.78],brakeMaterial));
      indicatorLights.push(box(vehicle,[.12,.1,.035],[x*1.42,.86,1.78],indicatorMaterial));
    }
    const direction=i%4<2?1:-1; // Two lanes each way; left-hand traffic.
    const lane=i%4;
    vehicle.rotation.y=direction===1?0:Math.PI;
    vehicle.position.set(laneX[lane],0,-200-Math.floor(i/4)*45);
    const driverProfile=i%3;
    vehicle.userData={
      lane,targetLane:lane,direction,
      speed:(GAME_SETTINGS.traffic.desiredSpeedMinimumKmh+Math.random()*(GAME_SETTINGS.traffic.desiredSpeedMaximumKmh-GAME_SETTINGS.traffic.desiredSpeedMinimumKmh))/3.6,
      cruiseSpeed:(GAME_SETTINGS.traffic.desiredSpeedMinimumKmh+Math.random()*(GAME_SETTINGS.traffic.desiredSpeedMaximumKmh-GAME_SETTINGS.traffic.desiredSpeedMinimumKmh))/3.6,
      timeHeadway:GAME_SETTINGS.traffic.idmTimeHeadwaySeconds,
      minimumGap:GAME_SETTINGS.traffic.idmMinimumGapMeters,
      frontSafetyGap:[31,26,22][driverProfile],
      rearSafetyGap:[24,20,18][driverProfile],
      laneChangeCooldown:Math.random()*GAME_SETTINGS.traffic.laneChangeCooldownSeconds,
      laneDecisionTimer:GAME_SETTINGS.traffic.laneCheckIntervalSeconds,laneChangePhase:0,laneChangeProgress:0,passed:false,
      brake:0,brakeLights,indicatorLights
    };
    vehicle.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
    scene.add(vehicle);
    trafficCars.push(vehicle);
  }
}
function updateTraffic(dt,playerSpeed){
  const laneX=[-4.875,-1.625,1.625,4.875];
  // Traffic is simulated in fixed road-world lane coordinates. Player steering,
  // camera movement and headlight flashes never push or pull AI vehicles sideways.
  const allTraffic=trafficCars;
  for(let i=0;i<trafficCars.length;i++){
    const vehicle=trafficCars[i],ai=vehicle.userData;
    const localLane=ai.lane;
    let leader=null,frontGap=Infinity;
    for(const other of allTraffic){
      if(other===vehicle)continue;
      const od=other.userData;
      if(od.direction!==ai.direction||od.lane!==localLane)continue;
      const gap=ai.direction*(vehicle.position.z-other.position.z)-4.2;
      if(gap>0&&gap<frontGap){frontGap=gap;leader=od;}
    }
    const accel=carFollowingAcceleration(ai.speed,ai.cruiseSpeed,frontGap,leader?ai.speed-leader.speed:0,{timeHeadway:ai.timeHeadway,minimumGap:ai.minimumGap});
    ai.speed=THREE.MathUtils.clamp(ai.speed+accel*dt,ai.direction===1?8:18,ai.cruiseSpeed);
    ai.brake=accel<-1.2?1:0;
    for(const light of ai.brakeLights)light.material.emissiveIntensity=ai.brake?2.2:.08;
    const indicatorOn=ai.targetLane!==ai.lane&&ai.laneChangePhase===1&&Math.sin(clock.elapsedTime*10)>0;
    for(const light of ai.indicatorLights)light.material.emissiveIntensity=indicatorOn?2.5:.05;
    ai.laneChangeCooldown=Math.max(0,ai.laneChangeCooldown-dt);
    ai.laneDecisionTimer=Math.max(0,ai.laneDecisionTimer-dt);
    if(ai.laneChangeCooldown===0&&ai.laneDecisionTimer===0&&ai.targetLane===ai.lane){
      ai.laneDecisionTimer=nextLaneChangeDelay(Math.random());
      const laneOptions=ai.direction===1?[0,1]:[2,3];
      const candidates=laneOptions.filter(lane=>lane!==ai.lane);
      let bestLane=ai.lane,bestAdvantage=GAME_SETTINGS.traffic.mobilMinimumAdvantageMps2;
      for(const candidate of candidates){
        const advantage=laneChangeAdvantage(vehicle,candidate,allTraffic,ai.direction);
        if(advantage>bestAdvantage){bestAdvantage=advantage;bestLane=candidate;}
      }
      if(bestLane!==ai.lane){ai.targetLane=bestLane;ai.laneChangePhase=1;ai.laneChangeProgress=0;ai.laneDecisionTimer=0;}
    }
    if(ai.targetLane!==ai.lane){
      if(ai.laneChangePhase===1){
        ai.laneChangeProgress+=dt;
        if(ai.laneChangeProgress>=GAME_SETTINGS.traffic.indicatorBeforeLaneChangeSeconds){ai.laneChangePhase=2;ai.laneChangeProgress=0;}
      }else if(ai.laneChangePhase===2){
        ai.laneChangeProgress+=dt;
        const t=THREE.MathUtils.clamp(ai.laneChangeProgress/GAME_SETTINGS.traffic.laneChangeDurationSeconds,0,1);
        const fromX=laneX[ai.lane],toX=laneX[ai.targetLane];
        vehicle.position.x=THREE.MathUtils.lerp(fromX,toX,t*t*(3-2*t));
        if(t>=1){ai.lane=ai.targetLane;ai.laneChangePhase=0;ai.laneChangeCooldown=nextLaneChangeDelay(Math.random());ai.laneDecisionTimer=nextLaneChangeDelay(Math.random());}
      }
    }else{
      const laneTarget=laneX[ai.lane];
      vehicle.position.x=THREE.MathUtils.damp(vehicle.position.x,laneTarget,3.2,dt);
    }
    const relativeSpeed=ai.direction===1?playerSpeed-ai.speed:playerSpeed+ai.speed;
    vehicle.position.z+=relativeSpeed*dt;
    if(ai.direction===1&&vehicle.position.z>4&&!ai.passed){
      ai.passed=true;
      const sideGap=Math.abs(vehicle.position.x-car.position.x);
      if(sideGap>1.8&&sideGap<4.5){score+=250;closeOvertakes++;}
    }
    // Recycle cars after they pass 50 m behind or leave the approach zone.
    if(vehicle.position.z>GAME_SETTINGS.traffic.removeBehindMeters||vehicle.position.z< -760){
      const lane=ai.direction===1?Math.floor(Math.random()*2):2+Math.floor(Math.random()*2);
      ai.lane=lane;ai.targetLane=lane;
      ai.speed=(GAME_SETTINGS.traffic.desiredSpeedMinimumKmh+Math.random()*(GAME_SETTINGS.traffic.desiredSpeedMaximumKmh-GAME_SETTINGS.traffic.desiredSpeedMinimumKmh))/3.6;
      ai.cruiseSpeed=(GAME_SETTINGS.traffic.desiredSpeedMinimumKmh+Math.random()*(GAME_SETTINGS.traffic.desiredSpeedMaximumKmh-GAME_SETTINGS.traffic.desiredSpeedMinimumKmh))/3.6;
      ai.laneChangeCooldown=nextLaneChangeDelay(Math.random());
      ai.laneDecisionTimer=nextLaneChangeDelay(Math.random());ai.laneChangePhase=0;ai.laneChangeProgress=0;
      vehicle.position.x=laneX[lane];
      vehicle.position.z=-200-Math.random()*100;ai.passed=false;
      vehicle.rotation.y=ai.direction===1?0:Math.PI;
    }
  }
}
function rebuildMap(mapId){
  activeMap = ["city","mountain"].includes(mapId) ? mapId : "highway";
  if(roadGroup){scene.remove(roadGroup);roadGroup=null;}
  for(const vehicle of trafficCars) scene.remove(vehicle);
  trafficCars.length=0;
  addRoad();
  addTraffic();
}
function init() {
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9bb4c5);
  scene.fog=new THREE.Fog(0x9bb4c5,100,470);
  camera=new THREE.PerspectiveCamera(56,innerWidth/innerHeight,.1,2600);
  camera.position.set(0,5.5,10);
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.15:1.5));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;
  scene.add(new THREE.HemisphereLight(0xd8efff,0x344238,2.1));
  const sun=new THREE.DirectionalLight(0xffedcf,2.5);
  sun.position.set(-30,55,35);
  sun.castShadow=true;
  const shadowSize=innerWidth<800?512:1024;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  sun.shadow.camera.left=-34;sun.shadow.camera.right=34;
  sun.shadow.camera.top=72;sun.shadow.camera.bottom=-72;
  sun.shadow.camera.near=.5;sun.shadow.camera.far=190;
  sun.shadow.bias=-.00025;sun.shadow.normalBias=.025;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun);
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
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.15:1.5));
}
function startDrive(mapId=activeMap){
  if(mapId!==activeMap) rebuildMap(mapId);
  const preset=selectedWeather==="storm"?(selectedTime==="night"?"nightStorm":"storm"):selectedWeather==="rain"?(selectedTime==="night"?"nightRain":"rain"):selectedTime;
  weatherSystem?.setPreset(preset,activeMap);
  if(roadSurfaceMaterial){roadSurfaceMaterial.roughness=weatherSystem && weatherSystem.isWet ? 0.35 : 0.94;roadSurfaceMaterial.metalness=weatherSystem && weatherSystem.isWet ? 0.22 : 0;}
  driving=true;paused=false;speed=0;distance=0;steering=0;score=0;closeOvertakes=0;vehiclePhysics.reset();
  // Enter immersive browser fullscreen from this user tap when supported.
  if(!document.fullscreenElement && document.documentElement.requestFullscreen){
    document.documentElement.requestFullscreen({navigationUI:"hide"}).then(()=>{
      if(screen.orientation?.lock) screen.orientation.lock("landscape").catch(()=>{});
    }).catch(()=>{});
  }
  car.position.set(-4.875,0,0);car.rotation.set(0,0,0);if(carBody){carBody.rotation.set(0,0,0);carBody.position.set(0,0,0);}
  collisionCooldown=0;collisionKick=0;
  roadGroup.position.set(0,0,0);
  trafficCars.forEach((vehicle,i)=>{const lane=i%4;vehicle.userData.lane=lane;vehicle.userData.targetLane=lane;vehicle.userData.laneChangeCooldown=nextLaneChangeDelay(Math.random());vehicle.userData.laneDecisionTimer=nextLaneChangeDelay(Math.random());vehicle.userData.laneChangePhase=0;vehicle.userData.laneChangeProgress=0;vehicle.userData.passed=false;vehicle.position.set([-4.875,-1.625,1.625,4.875][lane],0,-200-Math.floor(i/4)*45);vehicle.rotation.y=vehicle.userData.direction===1?0:Math.PI;});
  camera.position.set(0,4.0,8.2);cockpitView=false;cameraOffset.set(0,3.9,8.2);cameraAimOffset.set(0,1.05,-7.5);
  cameraTarget.set(0,1.05,-7.5);
  cameraInitialized = false;
  document.body.classList.add("driving");
  menu.classList.add("menu-hidden");
  hud.classList.remove("hidden");
  pauseLayer.classList.add("hidden");
  document.querySelector(".topbar").classList.add("menu-hidden");
  document.querySelector(".bottom-bar").classList.add("menu-hidden");
  document.querySelector("#map-select").classList.add("hidden");
}
function returnToMenu(){
  driving=false;paused=false;speed=0;
  document.querySelector("#map-select").classList.add("hidden");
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
  const left=keys.ArrowLeft||keys.KeyA;
  const right=keys.ArrowRight||keys.KeyD;
  const keyboardSteer=(left?-1:0)+(right?1:0);
  const target=THREE.MathUtils.clamp(keyboardSteer+steerInput,-1,1);
  const frontLeft=sampleRoadSurface(distance+1.38,car.position.x-1.02);
  const frontRight=sampleRoadSurface(distance+1.38,car.position.x+1.02);
  const rearLeft=sampleRoadSurface(distance-1.38,car.position.x-1.02);
  const rearRight=sampleRoadSurface(distance-1.38,car.position.x+1.02);
  const surfaceGrip=Math.min(frontLeft.grip,frontRight.grip,rearLeft.grip,rearRight.grip);
  const roadBumps=[frontLeft.height,frontRight.height,rearLeft.height,rearRight.height];
  const manualSteering=Math.abs(target)>.05;
  const ownLanes=[-4.875,-1.625];
  const laneCenter=ownLanes.reduce((best,lane)=>Math.abs(car.position.x-lane)<Math.abs(car.position.x-best)?lane:best,ownLanes[0]);
  const laneOffset=manualSteering?0:car.position.x-laneCenter;
  const state=vehiclePhysics.step(dt,{throttle:accel,brake,steer:target,surfaceGrip,roadBumps,headingError:manualSteering?0:car.rotation.y,laneOffset});
  playerBrakeLights.forEach(light=>light.material.emissiveIntensity=brake?2.6:.05);
  speed=state.kmh;
  steering=state.steering;
  updateEngineAudio();
  const move=state.speed*dt;
  const previousHeading=car.rotation.y;
  // Integrate yaw continuously. Do not clamp the car's world heading to 8°:
  // that setting is a slip-angle limit, not a limit on how far the car may turn.
  car.rotation.y+=state.yawRate*dt;
  const travelHeading=(previousHeading+car.rotation.y)*.5;
  const lateralMove=state.lateralSpeed*dt;
  // Move the actual car across the fixed road. Previously the road and traffic
  // were shifted together, which made steering look like the world was sliding.
  // Three.js forward is -Z, so negative yaw (right steer) moves toward +X.
  const worldShiftX=-Math.sin(travelHeading)*move-Math.cos(travelHeading)*lateralMove;
  distance+=move;
  score+=move*.1;
  const roadHalfWidth=GAME_SETTINGS.steering.roadHalfWidthMeters-GAME_SETTINGS.steering.roadEdgeMarginMeters;
  car.position.x=THREE.MathUtils.clamp(car.position.x+worldShiftX,-roadHalfWidth,roadHalfWidth);
  roadGroup.position.x=0;
  roadGroup.position.z=distance%2200;
  updateTraffic(dt,state.speed);
  // Predictive overlap check: apply one impact, then a short cooldown to avoid repeated damage.
  collisionCooldown=Math.max(0,collisionCooldown-dt);
  let hitVehicle=null;
  for(const vehicle of trafficCars){
    if(Math.abs(vehicle.position.x-car.position.x)<1.85&&Math.abs(vehicle.position.z-car.position.z)<3.9){
      hitVehicle=vehicle;break;
    }
  }
  if(hitVehicle&&collisionCooldown===0){
    collisionCooldown=.9;
    vehiclePhysics.speed=Math.max(0,vehiclePhysics.speed-7.5);
    vehiclePhysics.yawRate+=THREE.MathUtils.clamp((car.position.x-hitVehicle.position.x)*.12,-.22,.22);
    collisionKick=(car.position.x-hitVehicle.position.x>=0?1:-1)*.055;
    document.body.classList.remove("collision-hit");
    void document.body.offsetWidth;
    document.body.classList.add("collision-hit");
    window.setTimeout(()=>document.body.classList.remove("collision-hit"),180);
    speed=vehiclePhysics.speed*3.6;
  }
  // Chassis pitch/roll and four damped wheel travels make weight transfer visible.
  carBody.rotation.x=state.bodyPitch;
  carBody.rotation.z=state.bodyRoll+collisionKick;
  collisionKick=THREE.MathUtils.damp(collisionKick,0,7,dt);
  carBody.position.y=.01+(state.suspension[0]+state.suspension[1]+state.suspension[2]+state.suspension[3])*.25;
  const wheelSuspensionOrder=[0,2,1,3];
  wheels.forEach((w,i)=>{
    w.position.y=wheelBaseY[i]+state.suspension[wheelSuspensionOrder[i]];
    w.rotation.x-=state.speed*dt/.4;
  });
  const roadWheelAngle=-state.steeringAngle;
  frontWheels.forEach(w=>{w.rotation.y=roadWheelAngle;});
  camera.fov=THREE.MathUtils.damp(camera.fov,GAME_SETTINGS.camera.minimumFovDegrees+(GAME_SETTINGS.camera.maximumFovDegrees-GAME_SETTINGS.camera.minimumFovDegrees)*Math.min(speed/MAX_SPEED,1),2.4,dt);
  camera.updateProjectionMatrix();
  cameraOffset.z=8.2+Math.min(1.15,speed/55);
  cameraOffset.y=3.9+Math.min(.32,speed/95);
  cameraGoal.copy(cameraOffset).applyQuaternion(car.quaternion).add(car.position);
  cameraAimGoal.copy(cameraAimOffset).applyQuaternion(car.quaternion).add(car.position);
  cameraGoal.y+=Math.sin(clock.elapsedTime*28)*Math.min(.018,speed*.00025);
  if(!cameraInitialized){camera.position.copy(cameraGoal);cameraTarget.copy(cameraAimGoal);cameraInitialized=true;}
  else {
    camera.position.lerp(cameraGoal,1-Math.exp(-5.5*dt));
    cameraTarget.lerp(cameraAimGoal,1-Math.exp(-8.0*dt));
  }
  camera.lookAt(cameraTarget);
  speedReadout.textContent=String(Math.round(speed));
  const scoreNode=document.querySelector("#score-value");if(scoreNode)scoreNode.textContent=String(Math.floor(score));
  gearReadout.textContent=state.gear===0?"N":String(state.gear);
  const km=Math.floor(distance/1000);
  document.querySelector("#distance-value").textContent=km+"."+Math.floor((distance%1000)/100)+" KM";
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);
  try { update(dt); } catch(error) { console.error('Driving update failed:',error); }
  if(weatherSystem)weatherSystem.update(dt,car?.position||new THREE.Vector3());
  if(garageMode&&garageExperience){garageExperience.update(dt,true);camera.lookAt(0,1.15,0);}
  if(!driving&&!garageMode){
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
document.querySelector("#play-button").addEventListener("click",()=>{
  selectedMap=activeMap;
  document.querySelectorAll(".map-option").forEach(option=>{
    const selected=option.dataset.map===selectedMap;
    option.classList.toggle("selected",selected);
    option.setAttribute("aria-pressed",String(selected));
  });
  const picker=document.querySelector("#map-select");picker.classList.remove("hidden");picker.scrollTop=0;
});
document.querySelectorAll(".map-option").forEach(option=>option.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();
  selectedMap=option.dataset.map;
  document.querySelectorAll(".map-option").forEach(item=>{
    const selected=item===option;
    item.classList.toggle("selected",selected);
    item.setAttribute("aria-pressed",String(selected));
  });
}));
document.querySelector("#map-back").addEventListener("click",()=>document.querySelector("#map-select").classList.add("hidden"));
document.querySelector("#time-choice").addEventListener("change",e=>{selectedTime=e.target.value;});
document.querySelector("#weather-choice").addEventListener("change",e=>{selectedWeather=e.target.value;});
document.querySelector("#confirm-map").addEventListener("click",()=>{startEngineAudio();startDrive(selectedMap);});
function playThunder(){if(!engineAudio)return;try{const ctx=engineAudio.ctx,osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();osc.type="triangle";osc.frequency.setValueAtTime(58,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(24,ctx.currentTime+1.5);filter.type="lowpass";filter.frequency.value=140;gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.18,ctx.currentTime+.06);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+1.8);osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+1.85);}catch(_){}}
function startEngineAudio(){
  if(engineAudio)return;
  try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.type="sawtooth";osc.frequency.value=75;gain.gain.value=.0001;osc.connect(gain);gain.connect(ctx.destination);osc.start();engineAudio={ctx,osc,gain};}catch(e){console.warn("Engine audio unavailable",e);}
}
function updateEngineAudio(){if(!engineAudio)return;const {ctx,osc,gain}=engineAudio;if(ctx.state==="suspended")ctx.resume().catch(()=>{});osc.frequency.setTargetAtTime(65+speed*1.5,ctx.currentTime,.08);gain.gain.setTargetAtTime(driving&&!paused&&throttle?.035:.0001,ctx.currentTime,.12);}

document.querySelectorAll("[data-panel]").forEach(button=>button.addEventListener("click",()=>{
  if(button.dataset.panel==="garage")openGarage();
  else showNotice(button.dataset.panel.toUpperCase(),"Graphics, sound and detailed settings will arrive in later milestones.");
}));
function saveGarage(){try{localStorage.setItem("hr-garage-v1",JSON.stringify({wallet:garageWallet,owned:garageOwned,selected:garageSelected,color:garageColor}));}catch(_){}}
function applyPlayerGarageCar(){
  const paint=materials["556974:0.25:0.72"];
  if(paint)paint.color.set(garageColor);
  const spec=GARAGE_CARS[garageSelected]||GARAGE_CARS[0];
  if(car)car.scale.set(spec.width/1.95,1,spec.length/4.35);
}
function updateGaragePanel(){
  const spec=GARAGE_CARS[garageIndex],owned=garageOwned.includes(garageIndex);
  document.querySelector("#garage-car-name").textContent=spec.name;
  document.querySelector("#garage-car-subtitle").textContent=spec.subtitle;
  document.querySelector("#garage-car-count").textContent=String(garageIndex+1).padStart(2,"0")+" / 10";
  document.querySelector("#garage-wallet").textContent=garageWallet.toLocaleString("en-US")+" CR";
  document.querySelector("#garage-car-price").textContent=spec.price===0?"FREE":spec.price.toLocaleString("en-US")+" CR";
  document.querySelector("#garage-car-owned").textContent=owned?(garageSelected===garageIndex?"CURRENT CAR":"OWNED"):"LOCKED · PURCHASE TO UNLOCK";
  const action=document.querySelector("#garage-action");
  action.innerHTML=owned?(garageSelected===garageIndex?"SELECTED ✓":"SELECT CAR <span>→</span>"):"BUY CAR <span>→</span>";
  action.disabled=!owned&&garageWallet<spec.price;
  document.querySelectorAll("#garage-swatches button").forEach(b=>b.classList.toggle("active",b.dataset.color===garageColor));
}
function openGarage(){
  if(driving)return;
  garageMode=true;garageIndex=garageSelected;applyPlayerGarageCar();
  if(roadGroup)scene.remove(roadGroup);
  trafficCars.forEach(v=>scene.remove(v));car.visible=false;
  garageExperience=createGarageShowroom(THREE,garageIndex,garageColor);
  scene.add(garageExperience.group);
  scene.background=new THREE.Color(0x101b25);scene.fog=null;
  camera.fov=43;camera.position.set(0,7.2,17);camera.updateProjectionMatrix();
  document.body.classList.add("garage-open");menu.classList.add("menu-hidden");
  document.querySelector(".topbar").classList.add("menu-hidden");
  document.querySelector(".bottom-bar").classList.add("menu-hidden");
  document.querySelector("#garage-screen").classList.remove("hidden");
  updateGaragePanel();
}
function closeGarage(){
  if(!garageMode)return;
  garageMode=false;document.querySelector("#garage-screen").classList.add("hidden");
  document.body.classList.remove("garage-open");
  if(garageExperience){scene.remove(garageExperience.group);garageExperience.dispose();garageExperience=null;}
  if(roadGroup)scene.add(roadGroup);trafficCars.forEach(v=>scene.add(v));car.visible=true;
  const sky=activeMap==="city"?0x9bb4c5:0x91aebe;
  scene.background=new THREE.Color(sky);scene.fog=new THREE.Fog(sky,activeMap==="city"?85:145,activeMap==="city"?420:620);
  camera.fov=56;camera.position.set(0,6,12);camera.updateProjectionMatrix();weatherSystem?.setPreset("day",activeMap);
  menu.classList.remove("menu-hidden");document.querySelector(".topbar").classList.remove("menu-hidden");
  document.querySelector(".bottom-bar").classList.remove("menu-hidden");
}
document.querySelector("#garage-close").addEventListener("click",closeGarage);
function changeGarageCar(step){
  garageIndex=(garageIndex+step+GARAGE_CARS.length)%GARAGE_CARS.length;
  garageColor=GARAGE_CARS[garageIndex].color;
  garageExperience.select(garageIndex,garageColor);applyPlayerGarageCar();updateGaragePanel();
}
document.querySelector("#garage-prev").addEventListener("click",()=>changeGarageCar(-1));
document.querySelector("#garage-next").addEventListener("click",()=>changeGarageCar(1));
document.querySelectorAll("#garage-swatches button").forEach(button=>button.addEventListener("click",()=>{
  garageColor=button.dataset.color;garageExperience.select(garageIndex,garageColor);applyPlayerGarageCar();
  document.querySelectorAll("#garage-swatches button").forEach(b=>b.classList.toggle("active",b===button));saveGarage();
}));
document.querySelector("#garage-action").addEventListener("click",()=>{
  const spec=GARAGE_CARS[garageIndex];
  if(garageOwned.includes(garageIndex)){garageSelected=garageIndex;applyPlayerGarageCar();saveGarage();updateGaragePanel();return;}
  if(garageWallet<spec.price)return;
  garageWallet-=spec.price;garageOwned.push(garageIndex);garageSelected=garageIndex;applyPlayerGarageCar();saveGarage();updateGaragePanel();
});
document.querySelector("#garage-drive").addEventListener("click",()=>{
  closeGarage();selectedMap=activeMap;document.querySelector("#play-button").click();
});
let garagePointerX=null;
document.querySelector("#garage-screen").addEventListener("pointerdown",e=>{garagePointerX=e.clientX;});
document.querySelector("#garage-screen").addEventListener("pointermove",e=>{
  if(garagePointerX===null||!garageExperience)return;
  const dx=e.clientX-garagePointerX;garagePointerX=e.clientX;
  const display=garageExperience.group.children.find(o=>o.type==="Group"&&o.children.length>10);
  if(display)display.rotation.y+=dx*.012;
});
document.querySelector("#garage-screen").addEventListener("pointerup",()=>garagePointerX=null);
document.querySelector("#garage-screen").addEventListener("pointercancel",()=>garagePointerX=null);
function showNotice(title,copy){
  document.querySelector("#notice-title").textContent=title;
  document.querySelector("#notice-copy").textContent=copy;
  document.querySelector("#notice").classList.remove("hidden");
}
document.querySelector("#close-notice").addEventListener("click",()=>document.querySelector("#notice").classList.add("hidden"));
document.querySelector("#notice").addEventListener("click",e=>{if(e.target.id==="notice")e.currentTarget.classList.add("hidden")});
bindHold("steer-left",()=>steerInput=-1,()=>steerInput=0);
bindHold("steer-right",()=>steerInput=1,()=>steerInput=0);
bindHold("accelerator",()=>{throttle=true;startEngineAudio();},()=>throttle=false);
bindHold("brake",()=>{braking=true;},()=>braking=false);
document.querySelector("#pause-button").addEventListener("click",()=>setPaused(true));
document.querySelector("#lights-toggle").addEventListener("click",()=>{headlampsOn=!headlampsOn;headlampLights.forEach(light=>light.intensity=headlampsOn?13:0);document.querySelector("#lights-toggle").classList.toggle("active",headlampsOn);});
document.querySelector("#camera-toggle").addEventListener("click",()=>{cockpitView=!cockpitView;});
function startHorn(){if(hornNodes)return;try{const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx();const a=ctx.createOscillator(),b=ctx.createOscillator(),gain=ctx.createGain();a.type="sawtooth";b.type="square";a.frequency.value=392;b.frequency.value=494;gain.gain.value=.055;a.connect(gain);b.connect(gain);gain.connect(ctx.destination);a.start();b.start();hornNodes={ctx,a,b,gain};}catch(e){console.warn("Horn audio unavailable",e);}}
function stopHorn(){if(!hornNodes)return;const h=hornNodes;hornNodes=null;h.gain.gain.setTargetAtTime(.0001,h.ctx.currentTime,.035);setTimeout(()=>{try{h.a.stop();h.b.stop();h.ctx.close();}catch(_){}},140);}
bindHold("horn",startHorn,stopHorn);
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
