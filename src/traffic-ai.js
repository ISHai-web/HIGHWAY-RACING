// Lightweight highway traffic intelligence: IDM car-following and MOBIL-style safe gaps.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function carFollowingAcceleration(speed,desiredSpeed,gap=Infinity,closingSpeed=0){
  const acceleration=2.2;
  const comfortableBrake=3.2;
  const freeRoad=acceleration*(1-Math.pow(speed/Math.max(desiredSpeed,1),4));
  if(!Number.isFinite(gap))return clamp(freeRoad,-6,acceleration);
  const safeGap=6+speed*1.25+(speed*closingSpeed)/(2*Math.sqrt(acceleration*comfortableBrake));
  const interaction=Math.pow(Math.max(0,safeGap)/Math.max(gap,1),2);
  return clamp(acceleration*(1-Math.pow(speed/Math.max(desiredSpeed,1),4)-interaction),-6,acceleration);
}

export function isLaneChangeSafe(targetLane,vehicle,vehicles,direction){
  for(const other of vehicles){
    if(other===vehicle)continue;
    const data=other.userData;
    if(data.direction!==direction||(data.lane!==targetLane&&data.targetLane!==targetLane))continue;
    const gap=Math.abs(other.position.z-vehicle.position.z);
    const required=other.position.z<vehicle.position.z?26:20;
    if(gap<required)return false;
  }
  return true;
}
