import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/loaders/GLTFLoader.js";

const CARS = [
  {name:"TOYOTA SUPRA", subtitle:"JAPANESE STREET ICON", price:0, color:"#087fae", width:1.95, length:4.25, height:.95, roof:1.0, style:0},
  {name:"BMW M4 COMPETITION", subtitle:"PRECISION COUPE", price:35000, color:"#b7c5d1", width:2.02, length:4.45, height:1.02, roof:1.08, style:1},
  {name:"BMW M5", subtitle:"LUXURY PERFORMANCE", price:42000, color:"#283e68", width:2.04, length:4.7, height:1.08, roof:1.18, style:2},
  {name:"MERCEDES-AMG GT", subtitle:"GRAND TOURING", price:45000, color:"#a9aeb4", width:2.0, length:4.5, height:.98, roof:.94, style:3},
  {name:"PORSCHE 911 GT3 RS", subtitle:"TRACK-BRED LEGEND", price:55000, color:"#e9e9e4", width:2.0, length:4.35, height:.98, roof:.92, style:4},
  {name:"LAMBORGHINI HURACÁN", subtitle:"EXOTIC V10 SUPERCAR", price:55000, color:"#d7bd22", width:2.08, length:4.35, height:.88, roof:.83, style:5},
  {name:"LAMBORGHINI AVENTADOR", subtitle:"V12 FLAGSHIP", price:55000, color:"#b9c1c7", width:2.12, length:4.75, height:.9, roof:.8, style:6},
  {name:"NISSAN GT-R R35", subtitle:"TWIN-TURBO ALL-ROUNDER", price:40000, color:"#9d3039", width:2.05, length:4.65, height:1.08, roof:1.1, style:7},
  {name:"AUDI R8", subtitle:"MID-ENGINE QUATTRO", price:48000, color:"#e1e4e7", width:2.0, length:4.4, height:.9, roof:.86, style:8},
  {name:"FORD MUSTANG GT", subtitle:"AMERICAN V8 MUSCLE", price:30000, color:"#1558a5", width:2.08, length:4.75, height:1.12, roof:1.12, style:9}
];

export const GARAGE_CARS = CARS;

export function createGarageShowroom(THREE, initialIndex=0, initialColor=null) {
  const root = new THREE.Group();
  const mats = [];
  const material = (color, roughness=.5, metalness=.2, extra={}) => {
    const m = new THREE.MeshStandardMaterial({color, roughness, metalness, ...extra});
    mats.push(m); return m;
  };
  const addBox = (parent, size, pos, mat, rotation=null) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
    mesh.position.set(...pos);
    if(rotation) mesh.rotation.set(...rotation);
    mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  };
  const floorMat = material(0x26323b,.19,.72);
  const darkMat = material(0x111b24,.48,.42);
  const trimMat = material(0x9cb2bf,.28,.78);
  const glassMat = new THREE.MeshPhysicalMaterial({color:0xa8dff0,roughness:.08,metalness:.12,transparent:true,opacity:.16,side:THREE.DoubleSide});
  const warmMat = material(0xf2d8ad,.28,.12,{emissive:0x8b6134,emissiveIntensity:.25});
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(34,28),floorMat);
  floor.rotation.x=-Math.PI/2; floor.position.y=-.09; floor.receiveShadow=true; root.add(floor);
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(5.5,5.7,.16,72),material(0x344653,.2,.78));
  platform.position.y=.02; platform.receiveShadow=true; root.add(platform);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.3,.035,8,100),material(0x54dfff,.2,.65,{emissive:0x1a9bc2,emissiveIntensity:1.1}));
  ring.rotation.x=Math.PI/2; ring.position.y=.12; root.add(ring);

  // Airy glass pavilion with timber ceiling beams and skylights.
  for(const x of [-13.8,13.8]) for(const z of [-10.8,10.8]) addBox(root,[.42,7.1,.42],[x,3.5,z],trimMat);
  for(const x of [-13.8,13.8]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(21.4,6.4),glassMat);
    pane.position.set(x,3.55,0); pane.rotation.y=Math.PI/2; root.add(pane);
  }
  for(const z of [-10.8,10.8]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(27.6,6.4),glassMat);
    pane.position.set(0,3.55,z); root.add(pane);
  }
  addBox(root,[28.2,.35,.5],[0,6.9,-10.8],darkMat);
  addBox(root,[28.2,.35,.5],[0,6.9,10.8],darkMat);
  addBox(root,[.5,.35,21.6],[-13.8,6.9,0],darkMat);
  addBox(root,[.5,.35,21.6],[13.8,6.9,0],darkMat);
  for(let x=-12;x<=12;x+=3) {
    addBox(root,[.12,.2,21.2],[x,6.72,0],trimMat);
    addBox(root,[2.8,.08,8.8],[x,6.45,0],material(0xd9e7eb,.24,.2));
  }
  for(let z=-9;z<=9;z+=3) addBox(root,[27.2,.12,.12],[0,6.62,z],trimMat);
  for(let x=-10;x<=10;x+=5) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(3.8,.06,.13),warmMat);
    strip.position.set(x,6.25,0); root.add(strip);
  }
  // Display plinths, planters and palms at the perimeter.
  for(const x of [-11.4,11.4]) for(const z of [-7.8,7.8]) {
    const planter=addBox(root,[2.2,.55,2.2],[x,.18,z],material(0x303b40,.8,.12));
    const trunk=addBox(root,[.22,2.1,.22],[x,1.45,z],material(0x72543a,.9,0));
    const leafMat=material(0x285d45,.85,0);
    for(let k=0;k<7;k++) {
      const leaf=new THREE.Mesh(new THREE.ConeGeometry(.16,2.2,5),leafMat);
      leaf.position.set(x+Math.sin(k*Math.PI/3.5)*.65,2.55+Math.cos(k*Math.PI/3.5)*.25,z+Math.cos(k*Math.PI/3.5)*.65);
      leaf.rotation.z=Math.sin(k*Math.PI/3.5)*.65; root.add(leaf);
    }
  }
  for(const x of [-8,8]) {
    const column=addBox(root,[.28,5.7,.28],[x,2.85,-9.9],trimMat);
    addBox(root,[1.2,.12,.7],[x,5.65,-9.9],warmMat);
  }
  const carLights = [];
  // CC0 exterior models are shared by vehicle class; procedural geometry remains
  // available immediately and is replaced when the textured GLB finishes loading.
  const modelUrls = {
    sports: "https://mint.gg/free-3d-models/download/white-sports-car.glb",
    blue: "https://mint.gg/free-3d-models/download/blue-sports-car.glb",
    black: "https://mint.gg/free-3d-models/download/black-sports-car.glb",
    muscle: "https://mint.gg/free-3d-models/download/modern-muscle-car.glb"
  };
  const modelByCar = ["blue","sports","black","sports","sports","blue","black","blue","sports","muscle"];
  const loadedModels = new Map();
  const pendingModels = new Set();
  const gltfLoader = new GLTFLoader();
  function loadDisplayModel(key) {
    if(loadedModels.has(key)) return Promise.resolve(loadedModels.get(key));
    if(pendingModels.has(key)) return pendingModels.get(key);
    const task=new Promise((resolve,reject)=>{
      gltfLoader.load(modelUrls[key],gltf=>{
        const source=gltf.scene;
        source.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
        loadedModels.set(key,source);resolve(source);
      },undefined,reject);
    }).catch(error=>{console.warn("CC0 car model unavailable; using procedural showroom car:",key,error);return null;})
      .finally(()=>pendingModels.delete(key));
    pendingModels.add(key);return task;
  }
  function fitImportedCar(source,spec) {
    const model=source.clone(true);
    const bounds=new THREE.Box3().setFromObject(model);
    const size=bounds.getSize(new THREE.Vector3());
    const center=bounds.getCenter(new THREE.Vector3());
    model.position.sub(center);
    const scale=spec.length/Math.max(size.x,size.z);
    model.scale.setScalar(scale);
    const fitted=new THREE.Group();fitted.add(model);
    const fittedBounds=new THREE.Box3().setFromObject(fitted);
    fitted.position.y=-fittedBounds.min.y+.04;
    fitted.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
    return fitted;
  }
  const buildDisplayCar = (index, paint) => {
    const spec=CARS[index]||CARS[0], car=new THREE.Group();
    const bodyMat=material(new THREE.Color(paint||spec.color),.24,.72);
    const accent=material(0x101820,.24,.55), glass= new THREE.MeshPhysicalMaterial({color:0x6d9cad,metalness:.48,roughness:.1,transparent:true,opacity:.58});
    const tireMat=material(0x080b10,.88,.04), rimMat=material(0xb9c5cc,.2,.86);
    const w=spec.width, l=spec.length, h=spec.height, roof=spec.roof;
    addBox(car,[w,.42,l],[0,.64,0],bodyMat);
    addBox(car,[w*.94,.2,l*.28],[0,.91,-l*.32],bodyMat);
    addBox(car,[w*.92,.25,l*.25],[0,.86,l*.34],bodyMat);
    // Detailed cabin visible through the glass.
    for(const side of [-1,1]){
      addBox(car,[.07,roof*.65,.08],[side*w*.34,1.15,-l*.13],bodyMat);
      addBox(car,[.07,roof*.65,.08],[side*w*.34,1.15,l*.19],bodyMat);
    }
    const roofPart=addBox(car,[w*.68,.12,l*.24],[0,1.15+roof*.33,.02],bodyMat);
    const dashMat=material(0x111820,.5,.2),seatMat=material(0x202832,.82,.05);
    addBox(car,[w*.62,.18,.32],[0,1.08,-l*.19],dashMat);
    for(const side of [-1,1]){
      addBox(car,[w*.2,.48,.43],[side*w*.16,1.0,l*.08],seatMat);
      addBox(car,[w*.2,.12,.12],[side*w*.16,1.28,l*.16],seatMat);
    }
    const steering=new THREE.Mesh(new THREE.TorusGeometry(.16,.025,8,20),accent);
    steering.position.set(-w*.2,1.18,-l*.12);steering.rotation.y=Math.PI/2;car.add(steering);
    addBox(car,[w*.1,.12,.36],[0,.94,l*.0],accent);
    addBox(car,[w*.7,roof*.45,.07],[0,1.2,-l*.2],glass,[.42,0,0]);
    addBox(car,[w*.68,roof*.4,.07],[0,1.18,l*.22],glass,[-.42,0,0]);
    for(const side of [-1,1]) {
      addBox(car,[.075,.38,l*.36],[side*w*.36,1.16,0],bodyMat);
      const lamp=addBox(car,[.18,.09,.07],[side*w*.37,.82,-l*.49],material(0xc7f4ff,.18,.15,{emissive:0x7dcfff,emissiveIntensity:1.1}));
      carLights.push(lamp);
      addBox(car,[.18,.1,.06],[side*w*.37,.82,l*.49],material(0x7e1720,.24,.1,{emissive:0x6f0811,emissiveIntensity:.6}));
    }
    // Silhouette differences by vehicle class: low supercars, long GTs and muscle coupes.
    if([5,6,8].includes(spec.style)) {
      addBox(car,[w*1.02,.08,.16],[0,.92,l*.43],accent);
      addBox(car,[.09,.28,.1],[0,1.02,l*.42],accent);
    }
    if(spec.style===4||spec.style===6) {
      addBox(car,[w*1.08,.09,.3],[0,.94,l*.48],accent);
      addBox(car,[.1,.28,.1],[-w*.42,1.02,l*.48],accent);
      addBox(car,[.1,.28,.1],[w*.42,1.02,l*.48],accent);
    }
    if(spec.style===9) {
      addBox(car,[w*.96,.12,.55],[0,1.0,-l*.45],bodyMat);
      addBox(car,[w*.98,.14,.12],[0,.95,l*.47],accent);
    }
    for(const side of [-1,1]) for(const z of [-l*.34,l*.34]) {
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.23,24),tireMat);
      wheel.rotation.z=Math.PI/2;wheel.position.set(side*(w*.51),.43,z);wheel.castShadow=true;car.add(wheel);
      const rim=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.24,16),rimMat);
      rim.rotation.z=Math.PI/2;rim.position.set(side*(w*.515),.43,z);car.add(rim);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.245,12),accent);
      hub.rotation.z=Math.PI/2;hub.position.set(side*(w*.52),.43,z);car.add(hub);
    }
    car.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
    return car;
  };
  let currentCar=null, currentIndex=0, currentColor=initialColor||CARS[initialIndex]?.color||CARS[0].color;
  const select = (index,color=null) => {
    currentIndex=(index+CARS.length)%CARS.length;
    if(currentCar) root.remove(currentCar);
    currentColor=color||CARS[currentIndex].color;
    const selectedIndex=currentIndex, selectedColor=currentColor;
    currentCar=buildDisplayCar(currentIndex,currentColor);
    currentCar.position.set(0,.14,0);
    root.add(currentCar);
    const modelKey=modelByCar[currentIndex];
    loadDisplayModel(modelKey).then(source=>{
      if(!source||currentIndex!==selectedIndex||currentColor!==selectedColor)return;
      const imported=fitImportedCar(source,CARS[selectedIndex]);
      if(currentCar)root.remove(currentCar);
      currentCar=imported;currentCar.position.set(0,.14,0);root.add(currentCar);
    });
  };
  select(initialIndex,currentColor);
  const keyLight=new THREE.SpotLight(0xe8f8ff,190,38,Math.PI/3,.55,1.2);
  keyLight.position.set(-5,12,7);keyLight.target.position.set(0,0,0);keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);root.add(keyLight,keyLight.target);
  const fillLight=new THREE.PointLight(0x4acfff,65,25);fillLight.position.set(7,5,2);root.add(fillLight);
  const warmLight=new THREE.PointLight(0xffc78a,48,24);warmLight.position.set(-8,4,-7);root.add(warmLight);
  return {
    group:root,
    select,
    get index(){return currentIndex;},
    get color(){return currentColor;},
    update(dt,autoRotate=true){if(currentCar&&autoRotate)currentCar.rotation.y+=dt*.22;},
    dispose(){root.clear();mats.forEach(m=>m.dispose());}
  };
}
