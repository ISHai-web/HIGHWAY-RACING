// Mobile-conscious dynamic weather, lighting and precipitation for HIGHWAY RACING.
export function createWeatherSystem(THREE, scene, sun, hemisphere, onThunder=()=>{}) {
  const count = 950;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count);
  for (let i=0;i<count;i++) {
    positions[i*3]=(Math.random()-.5)*42;
    positions[i*3+1]=Math.random()*28+2;
    positions[i*3+2]=-Math.random()*90+18;
    velocities[i]=18+Math.random()*22;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
  const rain = new THREE.Points(geometry,new THREE.PointsMaterial({color:0xb9d9ed,size:.075,transparent:true,opacity:.72,sizeAttenuation:true}));
  rain.frustumCulled=false;
  rain.visible=false;
  scene.add(rain);
  const lightning = new THREE.PointLight(0xd9edff,0,260,1.5);
  lightning.position.set(-15,42,-55);
  scene.add(lightning);
  const nightFill = new THREE.DirectionalLight(0x7898d0,.0);
  nightFill.position.set(18,25,-20);
  scene.add(nightFill);
  const presets = {
    day:{sky:0x9bbbc9,fog:0x9bbbc9,near:105,far:600,sun:2.45,hemi:1.9,night:false,rain:false,storm:false},
    night:{sky:0x071321,fog:0x101d2c,near:70,far:390,sun:.12,hemi:.42,night:true,rain:false,storm:false},
    rain:{sky:0x657783,fog:0x657783,near:65,far:330,sun:1.0,hemi:1.15,night:false,rain:true,storm:false},
    storm:{sky:0x344451,fog:0x344451,near:38,far:230,sun:.48,hemi:.72,night:false,rain:true,storm:true},
    nightRain:{sky:0x091522,fog:0x182637,near:45,far:250,sun:.08,hemi:.3,night:true,rain:true,storm:false},\n    nightStorm:{sky:0x050d18,fog:0x111d2b,near:32,far:190,sun:.035,hemi:.22,night:true,rain:true,storm:true}
  };
  let active="day", elapsed=0, flashTimer=5;
  function setPreset(name,map="highway") {
    active=presets[name]?name:"day";
    const p=presets[active];
    scene.background.set(p.sky);
    scene.fog=new THREE.Fog(p.fog,p.near,p.far);
    sun.intensity=p.sun;
    hemisphere.intensity=p.hemi;
    nightFill.intensity=p.night?1.05:0;
    rain.visible=p.rain;
    rain.material.opacity=active==="storm"?.9:.62;
    rain.material.size=active==="storm"?.095:.065;
    lightning.intensity=0;
    return p;
  }
  function update(dt, carPosition) {
    elapsed+=dt;
    if(rain.visible) {
      const a=geometry.attributes.position.array;
      for(let i=0;i<count;i++) {
        const k=i*3;
        a[k]-=dt*2.8;
        a[k+1]-=dt*velocities[i];
        a[k+2]+=dt*5.5;
        if(a[k+1]<0) {
          a[k]=carPosition.x+(Math.random()-.5)*42;
          a[k+1]=18+Math.random()*15;
          a[k+2]=carPosition.z-12-Math.random()*82;
        }
      }
      geometry.attributes.position.needsUpdate=true;
      rain.position.set(0,0,0);
    }
    if(active==="storm") {
      flashTimer-=dt;
      if(flashTimer<=0) {
        lightning.intensity=5+Math.random()*13;
        flashTimer=2.8+Math.random()*8;
      } else lightning.intensity=Math.max(0,lightning.intensity-dt*22);
    } else lightning.intensity=0;
  }
  function dispose() {
    scene.remove(rain,lightning,nightFill);
    geometry.dispose();rain.material.dispose();
  }
  return {setPreset,update,dispose,get active(){return active;},get isNight(){return presets[active].night;},get isWet(){return presets[active].rain;}};
}
