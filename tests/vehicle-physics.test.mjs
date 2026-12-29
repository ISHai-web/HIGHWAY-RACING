import test from "node:test";
import assert from "node:assert/strict";
import { VehiclePhysics } from "../src/vehicle-physics.js";
import { GAME_SETTINGS } from "../src/game-settings.js";

test("throttle builds speed and automatic gearbox changes up",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<900;i++)car.step(1/60,{throttle:true});
  const state=car.snapshot();
  assert.ok(state.kmh>80,"car should accelerate");
  assert.ok(state.kmh<=240,"speed must respect limiter");
  assert.ok(state.gear>=2,"automatic transmission should shift up");
});
test("coasting and braking reduce speed",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<480;i++)car.step(1/60,{throttle:true});
  const before=car.speed;
  for(let i=0;i<90;i++)car.step(1/60,{});
  const coast=car.speed;
  for(let i=0;i<60;i++)car.step(1/60,{brake:true});
  assert.ok(coast<before,"coasting should lose speed at the guide rate");
  assert.ok(car.speed<coast,"braking should slow the car further");
});
test("steering creates a stable turn and chassis weight transfer",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<600;i++)car.step(1/60,{throttle:true});
  for(let i=0;i<120;i++)car.step(1/60,{throttle:true,steer:1});
  const state=car.snapshot();
  assert.ok(state.yawRate<0,"rightward input convention should produce signed yaw");
  assert.ok(Math.abs(state.yawRate)<1.5,"yaw rate should remain bounded");
  assert.ok(Math.abs(state.bodyRoll)>0,"cornering should roll the chassis");
  assert.ok(state.suspension.some(v=>Math.abs(v)>0),"suspension should respond");
});
test("reset returns the vehicle to a stationary neutral state",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<180;i++)car.step(1/60,{throttle:true,steer:-1});
  car.reset();
  const state=car.snapshot();
  assert.equal(state.speed,0);
  assert.equal(state.yawRate,0);
  assert.equal(state.gear,0);
  assert.ok(state.suspension.every(v=>v===0));
});

test("high-speed steering stays within tyre grip limits",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<1800;i++)car.step(1/60,{throttle:true});
  for(let i=0;i<90;i++)car.step(1/60,{throttle:true,steer:1});
  const state=car.snapshot();
  assert.ok(state.kmh>230,"test should reach highway speed");
  assert.ok(Math.abs(state.yawRate)<.2,"high-speed yaw must remain calm");
  assert.ok(Math.abs(state.lateralAcceleration)<=GAME_SETTINGS.steering.maximumLateralAccelerationMps2+1e-6,"lateral force must stay within configured tyre grip");
});

test("rough surfaces reduce available cornering grip",()=>{
  const dry=new VehiclePhysics(),rough=new VehiclePhysics();
  for(let i=0;i<900;i++){dry.step(1/60,{throttle:true});rough.step(1/60,{throttle:true,surfaceGrip:.72});}
  for(let i=0;i<90;i++){dry.step(1/60,{throttle:true,steer:1});rough.step(1/60,{throttle:true,steer:1,surfaceGrip:.72});}
  assert.ok(Math.abs(rough.snapshot().lateralAcceleration)<=Math.abs(dry.snapshot().lateralAcceleration)+1e-6);
});

test("released steering returns the heading toward straight ahead",()=>{
  const car=new VehiclePhysics();
  for(let i=0;i<900;i++)car.step(1/60,{throttle:true});
  let heading=0;
  for(let i=0;i<90;i++){const state=car.step(1/60,{throttle:true,steer:1});heading+=state.yawRate/60;}
  const turned=Math.abs(heading);
  for(let i=0;i<240;i++){const state=car.step(1/60,{throttle:true,steer:0,headingError:heading,laneOffset:.6});heading+=state.yawRate/60;}
  assert.ok(Math.abs(heading)<turned,"lane assist should bring the car back toward straight");
});

test("Step 1 uses the guide's exact throttle, brake and coast rates",()=>{
  const throttleCar=new VehiclePhysics();
  let state=throttleCar.step(1/120,{throttle:true});
  assert.ok(Math.abs(state.longitudinalAcceleration-GAME_SETTINGS.speed.throttleAccelerationMps2)<1e-8);
  const brakeCar=new VehiclePhysics();
  brakeCar.speed=10;
  state=brakeCar.step(1/120,{brake:true});
  assert.ok(Math.abs(state.longitudinalAcceleration+GAME_SETTINGS.speed.brakeDecelerationMps2)<1e-8);
  const coastCar=new VehiclePhysics();
  coastCar.speed=10;
  state=coastCar.step(1/120,{});
  assert.ok(Math.abs(state.longitudinalAcceleration+GAME_SETTINGS.speed.coastDecelerationMps2)<1e-8);
});
test("Step 1 never exceeds 240 km/h or rolls backwards",()=>{
  const car=new VehiclePhysics();
  car.speed=car.maxSpeed;
  const atLimit=car.step(1/60,{throttle:true});
  assert.ok(atLimit.kmh<=GAME_SETTINGS.speed.topSpeedKmh+1e-8);
  car.speed=.01;
  const stopped=car.step(.05,{brake:true});
  assert.equal(stopped.speed,0);
  assert.ok(stopped.speed>=0);
});

test("steering follows a curved path instead of moving sideways",()=>{
  const car=new VehiclePhysics();
  car.speed=25;
  let heading=0;
  for(let i=0;i<300;i++){
    const state=car.step(1/60,{steer:1});
    heading+=state.yawRate/60;
  }
  const state=car.snapshot();
  assert.ok(heading<-.15,"right input should create a sustained right-hand curve");
  assert.ok(Math.abs(state.lateralSpeed)<1,"normal tyres should prevent large sideways sliding");
  assert.ok(Math.abs(state.steeringAngle)<=GAME_SETTINGS.steering.maximumFrontWheelAngleDegrees*Math.PI/180+1e-8);
});
test("heading is allowed to turn through more than eight degrees",()=>{
  const car=new VehiclePhysics();
  car.speed=25;
  let heading=0;
  for(let i=0;i<360;i++){
    const state=car.step(1/60,{steer:1});
    heading+=state.yawRate/60;
  }
  assert.ok(Math.abs(heading)>Math.PI/180*8,"8 degrees limits tyre slip, not the total direction of travel");
});
test("releasing steering progressively straightens the car",()=>{
  const car=new VehiclePhysics();
  car.speed=25;
  let heading=0;
  for(let i=0;i<120;i++){const s=car.step(1/60,{steer:1});heading+=s.yawRate/60;}
  const before=Math.abs(heading);
  for(let i=0;i<240;i++){const s=car.step(1/60,{steer:0,headingError:heading,laneOffset:0});heading+=s.yawRate/60;}
  assert.ok(Math.abs(heading)<before,"heading should recover after steering release");
});

test("lane assist steers back toward the lane instead of pushing farther away",()=>{
  const car=new VehiclePhysics();
  car.speed=20;
  const state=car.step(1/60,{steer:0,headingError:0,laneOffset:.6});
  assert.ok(state.yawRate>0,"a car right of lane centre must steer left");
});
