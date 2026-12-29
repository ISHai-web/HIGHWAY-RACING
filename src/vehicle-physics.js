import { GAME_SETTINGS } from "./game-settings.js";

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const damp=(current,target,rate,dt)=>current+(target-current)*(1-Math.exp(-rate*dt));
const radians=degrees=>degrees*Math.PI/180;

export class VehiclePhysics {
  constructor(){
    this.mass=1550; this.wheelRadius=.34; this.wheelbase=2.7;
    this.maxSpeed=GAME_SETTINGS.speed.topSpeedKmh/3.6;
    this.gears=[3.20,2.10,1.52,1.18,.92,.74]; this.finalDrive=3.42;
    this.maxTorque=470; this.speed=0; this.steering=0; this.yawRate=0;
    this.lateralSpeed=0; this.engineRPM=900; this.gear=0; this.shiftTimer=0;
    this.longitudinalAcceleration=0; this.lateralAcceleration=0;
    this.bodyPitch=0; this.bodyRoll=0; this.pitchVelocity=0; this.rollVelocity=0;
    this.wheelSpin=0; this.suspension=[0,0,0,0]; this.suspensionVelocity=[0,0,0,0]; this.slip=0;
  }
  reset(){
    this.speed=0;this.steering=0;this.yawRate=0;this.lateralSpeed=0;
    this.engineRPM=900;this.gear=0;this.shiftTimer=0;
    this.longitudinalAcceleration=0;this.lateralAcceleration=0;
    this.bodyPitch=0;this.bodyRoll=0;this.pitchVelocity=0;this.rollVelocity=0;
    this.wheelSpin=0;this.slip=0;this.suspension.fill(0);this.suspensionVelocity.fill(0);
  }
  torqueAt(rpm){
    const x=clamp((rpm-900)/(6500-900),0,1);
    return this.maxTorque*(.72+.28*Math.sin(Math.PI*x*.78));
  }
  step(frameDt,input={}){
    const dt=clamp(frameDt,0,.05);
    const throttle=!!input.throttle, brake=!!input.brake, handbrake=!!input.handbrake;
    const targetSteer=clamp(input.steer||0,-1,1);
    const surfaceGrip=clamp(input.surfaceGrip??1,.55,1.05);
    const bumps=Array.isArray(input.roadBumps)?input.roadBumps:[0,0,0,0];
    const headingError=Number.isFinite(input.headingError)?input.headingError:0;
    const laneOffset=Number.isFinite(input.laneOffset)?input.laneOffset:0;
    const steps=Math.max(1,Math.ceil(dt/(1/120))),h=dt/steps;
    for(let i=0;i<steps;i++)this.substep(h,throttle,brake,handbrake,targetSteer,surfaceGrip,bumps,headingError,laneOffset);
    return this.snapshot();
  }
  substep(dt,throttle,brake,handbrake,targetSteer,grip,bumps,headingError,laneOffset){
    if(dt<=0)return;
    const v=this.speed, kmh=v*3.6;
    const rpm=v/this.wheelRadius*60/(2*Math.PI)*(this.gears[this.gear]||this.gears[0])*this.finalDrive;
    this.engineRPM=clamp(rpm,900,6800);
    if(this.shiftTimer>0)this.shiftTimer=Math.max(0,this.shiftTimer-dt);
    if(this.shiftTimer===0){
      if(this.engineRPM>6500&&this.gear<this.gears.length-1){this.gear++;this.shiftTimer=.24;}
      else if(this.engineRPM<2550&&this.gear>0){this.gear--;this.shiftTimer=.20;}
    }
    const ratio=v/this.maxSpeed;
    const acceleration=brake?-GAME_SETTINGS.speed.brakeDecelerationMps2:
      throttle?GAME_SETTINGS.speed.throttleAccelerationMps2*(1-ratio*ratio):
      -GAME_SETTINGS.speed.coastDecelerationMps2;
    const oldSpeed=this.speed;
    this.speed=clamp(this.speed+acceleration*dt,0,this.maxSpeed);
    this.longitudinalAcceleration=(this.speed-oldSpeed)/dt;

    // Steering input is a normalized percentage with the guide's 0.25s/0.18s response.
    const steeringSeconds=targetSteer===0?GAME_SETTINGS.steering.returnToCenterSeconds:GAME_SETTINGS.steering.reachFullInputSeconds;
    const steeringStep=dt/Math.max(steeringSeconds,.001);
    this.steering=targetSteer===0
      ? this.steering+clamp(-this.steering,-steeringStep,steeringStep)
      : this.steering+clamp(targetSteer-this.steering,-steeringStep,steeringStep);
    this.steering=clamp(this.steering,-1,1);

    const speedFactor=Math.min(kmh/GAME_SETTINGS.steering.sidewaysSpeedReferenceKmh,1);
    const manualSteering=Math.abs(targetSteer)>.01;
    const assist= !manualSteering && this.speed>2;
    const laneRecovery=assist?clamp(-laneOffset*.85,-1.5,1.5):0;
    const requestedLateral=this.steering*GAME_SETTINGS.steering.maximumSidewaysSpeedMps*speedFactor+laneRecovery;
    const traction=clamp(grip*(handbrake?.62:1),.35,1.05);
    const lateralLimit=Math.max(.1,Math.min(GAME_SETTINGS.steering.maximumSidewaysSpeedMps,this.speed*.35))*traction;
    this.lateralSpeed=damp(this.lateralSpeed,clamp(requestedLateral,-lateralLimit,lateralLimit),handbrake?3.2:8.5,dt);
    const movementAngle=Math.atan2(this.lateralSpeed,Math.max(this.speed,.1));
    const maxNose=radians(GAME_SETTINGS.steering.maximumNoseAngleDegrees);
    const desiredYaw=clamp(-movementAngle*1.25,-maxNose,maxNose)*Math.min(this.speed/5,1);
    const headingAssist=assist?clamp(-headingError*1.5,-.22,.22):0;
    const yawTarget=clamp(desiredYaw+headingAssist,-maxNose,maxNose);
    this.yawRate=damp(this.yawRate,yawTarget,manualSteering?7:4.5,dt);
    this.lateralAcceleration=clamp((this.lateralSpeed-(this._previousLateralSpeed??0))/dt,-9.81*grip,9.81*grip);
    this._previousLateralSpeed=this.lateralSpeed;
    this.slip=clamp(Math.abs(this.lateralSpeed)/Math.max(this.speed,2),0,1);

    // Body-only pitch/roll targets; the rendering layer keeps wheels and collision root separate.
    const pitchTarget=clamp(this.longitudinalAcceleration*GAME_SETTINGS.body.pitchMultiplier,
      GAME_SETTINGS.body.pitchLimitDownDegrees,GAME_SETTINGS.body.pitchLimitUpDegrees);
    const rollTarget=clamp(this.lateralAcceleration*GAME_SETTINGS.body.rollMultiplier,
      -GAME_SETTINGS.body.rollLimitDegrees,GAME_SETTINGS.body.rollLimitDegrees);
    this.pitchVelocity+=( (pitchTarget-this.bodyPitch)*GAME_SETTINGS.body.springStrength-this.pitchVelocity*GAME_SETTINGS.body.springDamping)*dt;
    this.bodyPitch+=this.pitchVelocity*dt;
    this.rollVelocity+=( (rollTarget-this.bodyRoll)*GAME_SETTINGS.body.springStrength-this.rollVelocity*GAME_SETTINGS.body.springDamping)*dt;
    this.bodyRoll+=this.rollVelocity*dt;
    this.wheelSpin+=this.speed/this.wheelRadius*dt;
    const targets=[this.bodyPitch*.55+this.bodyRoll*.5,this.bodyPitch*.55-this.bodyRoll*.5,-this.bodyPitch*.45+this.bodyRoll*.5,-this.bodyPitch*.45-this.bodyRoll*.5];
    for(let i=0;i<4;i++){
      const roadHeight=clamp(bumps[i]||0,-.11,.11);
      const force=(targets[i]+roadHeight-this.suspension[i])*95-this.suspensionVelocity[i]*15;
      this.suspensionVelocity[i]+=force*dt;
      this.suspension[i]=clamp(this.suspension[i]+this.suspensionVelocity[i]*dt,-.13,.13);
    }
  }
  snapshot(){
    return {speed:this.speed,kmh:this.speed*3.6,steering:this.steering,yawRate:this.yawRate,
      lateralSpeed:this.lateralSpeed,longitudinalAcceleration:this.longitudinalAcceleration,
      lateralAcceleration:this.lateralAcceleration,engineRPM:this.engineRPM,
      gear:this.speed<.5?0:this.gear+1,bodyPitch:radians(this.bodyPitch),bodyRoll:radians(this.bodyRoll),
      wheelSpin:this.wheelSpin,slip:this.slip,suspension:[...this.suspension]};
  }
}
