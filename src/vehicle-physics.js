// Lightweight sports-car dynamics for mobile browsers.
// Based on a dynamic bicycle model with drivetrain, tyre-force limits,
// aerodynamic drag, speed-sensitive steering and spring-damper wheel animation.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const damp=(current,target,rate,dt)=>current+(target-current)*(1-Math.exp(-rate*dt));

export class VehiclePhysics {
  constructor(){
    this.mass=1550;
    this.wheelRadius=.34;
    this.wheelbase=2.7;
    this.maxSpeed=240/3.6;
    this.gears=[3.20,2.10,1.52,1.18,.92,.74];
    this.finalDrive=3.42;
    this.efficiency=.88;
    this.maxTorque=470;
    this.speed=0;
    this.steering=0;
    this.yawRate=0;
    this.lateralSpeed=0;
    this.engineRPM=900;
    this.gear=0;
    this.shiftTimer=0;
    this.longitudinalAcceleration=0;
    this.lateralAcceleration=0;
    this.bodyPitch=0;
    this.bodyRoll=0;
    this.wheelSpin=0;
    this.suspension=[0,0,0,0];
    this.suspensionVelocity=[0,0,0,0];
    this.slip=0;
  }
  reset(){
    this.speed=0;this.steering=0;this.yawRate=0;this.lateralSpeed=0;
    this.engineRPM=900;this.gear=0;this.shiftTimer=0;
    this.longitudinalAcceleration=0;this.lateralAcceleration=0;
    this.bodyPitch=0;this.bodyRoll=0;this.wheelSpin=0;this.slip=0;
    this.suspension.fill(0);this.suspensionVelocity.fill(0);
  }
  torqueAt(rpm){
    const x=clamp((rpm-900)/(6500-900),0,1);
    // Broad naturally aspirated sports-car torque curve.
    return this.maxTorque*(.72+.28*Math.sin(Math.PI*x*.78))*(rpm<1100?.82:1);
  }
  step(frameDt,input={}){
    const dt=clamp(frameDt,0,.05);
    const throttle=input.throttle?1:0;
    const brake=input.brake?1:0;
    const handbrake=input.handbrake?1:0;
    const targetSteer=clamp(input.steer||0,-1,1);
    const surfaceGrip=clamp(input.surfaceGrip??1,.55,1.05);
    const roadBumps=Array.isArray(input.roadBumps)?input.roadBumps:[0,0,0,0];
    const headingError=Number.isFinite(input.headingError)?input.headingError:0;
    const laneOffset=Number.isFinite(input.laneOffset)?input.laneOffset:0;
    const substeps=Math.max(1,Math.ceil(dt/(1/120)));
    const h=dt/substeps;
    for(let n=0;n<substeps;n++)this.substep(h,throttle,brake,handbrake,targetSteer,surfaceGrip,roadBumps,headingError,laneOffset);
    return this.snapshot();
  }
  substep(dt,throttle,brake,handbrake,targetSteer,surfaceGrip,roadBumps,headingError,laneOffset){
    if(dt<=0)return;
    const v=this.speed;
    const kmh=v*3.6;
    const wheelRPM=v/this.wheelRadius*60/(2*Math.PI);
    const ratio=this.gears[this.gear]||this.gears[0];
    this.engineRPM=clamp(wheelRPM*ratio*this.finalDrive,900,6800);
    if(this.shiftTimer>0)this.shiftTimer=Math.max(0,this.shiftTimer-dt);
    if(this.shiftTimer===0){
      if(this.engineRPM>6500&&this.gear<this.gears.length-1){this.gear++;this.shiftTimer=.24;}
      else if(this.engineRPM<2550&&this.gear>0){this.gear--;this.shiftTimer=.20;}
    }
    const currentRatio=this.gears[this.gear];
    this.engineRPM=clamp(wheelRPM*currentRatio*this.finalDrive,900,6800);
    const torque=this.torqueAt(this.engineRPM);
    const driveForce=throttle&&this.shiftTimer===0?torque*currentRatio*this.finalDrive*this.efficiency/this.wheelRadius:0;
    const tractionLimit=this.mass*9.81*1.02;
    const usableDrive= Math.min(driveForce,tractionLimit);
    const aeroDrag=.5*1.225*.68*v*v;
    const rollingResistance=this.mass*9.81*.014;
    let acceleration=(usableDrive-aeroDrag-rollingResistance)/this.mass;
    if(!throttle)acceleration= -Math.min(v/Math.max(dt,.001),aeroDrag/this.mass+rollingResistance/this.mass);
    if(brake){
      const brakeDecel=9.2*(1-.12*handbrake);
      acceleration-=Math.min(brakeDecel,v/Math.max(dt,.001));
    }
    const oldSpeed=this.speed;
    this.speed=clamp(this.speed+acceleration*dt,0,this.maxSpeed);
    this.longitudinalAcceleration=(this.speed-oldSpeed)/dt;
    const velocity=this.speed;
    const steeringRate=3.6/(1+velocity/42)+.9;
    this.steering=damp(this.steering,targetSteer,steeringRate,dt);
    const maxRoadWheelAngle=.48/(1+velocity/38)+.018;
    const roadWheelAngle=-this.steering*maxRoadWheelAngle;
    const grip=(handbrake ? .62 : 1.0)*surfaceGrip;
    // A friction-circle limit shares tyre force between braking/acceleration and cornering.
    const longitudinalUse=clamp(Math.abs(this.longitudinalAcceleration)/(9.81*grip),0,.94);
    const maxLateralAcceleration=9.81*grip*Math.sqrt(1-longitudinalUse*longitudinalUse);
    // Braking loads the front axle; acceleration loads the rear. This gently changes balance.
    const frontLoadShare=clamp(.56-this.longitudinalAcceleration*.025,.44,.68);
    const rearLoadShare=1-frontLoadShare;
    const axleBalance=clamp(.62*Math.sqrt(frontLoadShare/.56)+.38*Math.sqrt(rearLoadShare/.44),.82,1.08);
    const understeer=1+Math.max(0,velocity-22)*.0022;
    const driverYaw=velocity*Math.tan(roadWheelAngle)/(this.wheelbase*understeer);
    // Gentle lane-keeping assist: straighten heading and ease back to the nearest lane after release.
    const assistEnabled=Math.abs(targetSteer)<.05&&velocity>2;
    const headingCorrection=assistEnabled?clamp(-headingError*1.15,-.34,.34):0;
    const requestedYaw=driverYaw+headingCorrection;
    const maxYaw=velocity>.5?maxLateralAcceleration*axleBalance/velocity:3.2;
    const stableYaw=clamp(requestedYaw,-maxYaw,maxYaw);
    const yawResponse=velocity>25?7.5:10.5;
    this.yawRate=damp(this.yawRate,stableYaw,yawResponse,dt);
    // Centripetal acceleration is speed multiplied by yaw rate; use it for body roll and load transfer.
    this.lateralAcceleration=clamp(this.yawRate*velocity,-maxLateralAcceleration,maxLateralAcceleration);
    const laneCorrection=assistEnabled?clamp(-laneOffset*.85,-1.8,1.8):0;
    const targetLateralSpeed=clamp(this.yawRate*velocity*.075+laneCorrection,-velocity*.18,velocity*.18);
    this.lateralSpeed=damp(this.lateralSpeed,targetLateralSpeed,handbrake?2.8:7.5,dt);
    this.slip=clamp(Math.abs(this.lateralSpeed)/Math.max(velocity,2),0,1);
    this.bodyRoll=damp(this.bodyRoll,clamp(-this.lateralAcceleration/9.81*.075,-.095,.095),5.5,dt);
    this.bodyPitch=damp(this.bodyPitch,clamp(-this.longitudinalAcceleration/9.81*.045,-.055,.07),4.5,dt);
    this.wheelSpin+=velocity/this.wheelRadius*dt;
    // Four visual spring-damper units: front/rear pitch and left/right roll.
    const targets=[
      this.bodyPitch*.55+this.bodyRoll*.5,
      this.bodyPitch*.55-this.bodyRoll*.5,
      -this.bodyPitch*.45+this.bodyRoll*.5,
      -this.bodyPitch*.45-this.bodyRoll*.5
    ];
    for(let i=0;i<4;i++){
      const roadHeight=clamp(roadBumps[i]||0,-.11,.11);
      const springForce=(targets[i]+roadHeight-this.suspension[i])*95;
      const dampingForce=this.suspensionVelocity[i]*15;
      this.suspensionVelocity[i]+=(springForce-dampingForce)*dt;
      this.suspension[i]=clamp(this.suspension[i]+this.suspensionVelocity[i]*dt,-.13,.13);
    }
  }
  snapshot(){
    return {
      speed:this.speed,kmh:this.speed*3.6,steering:this.steering,
      yawRate:this.yawRate,lateralSpeed:this.lateralSpeed,
      longitudinalAcceleration:this.longitudinalAcceleration,
      lateralAcceleration:this.lateralAcceleration,
      engineRPM:this.engineRPM,gear:this.speed<.5?0:this.gear+1,
      bodyPitch:this.bodyPitch,bodyRoll:this.bodyRoll,
      wheelSpin:this.wheelSpin,slip:this.slip,
      suspension:[...this.suspension]
    };
  }
}
