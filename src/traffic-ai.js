// Compact IDM car-following and MOBIL-style lane selection for mobile traffic.
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function carFollowingAcceleration(speed,desiredSpeed,gap=Infinity,closingSpeed=0,driver={}){
  const acceleration=driver.acceleration??2.2;
  const comfortableBrake=driver.comfortableBrake??3.2;
  const timeHeadway=driver.timeHeadway??1.25;
  const minimumGap=driver.minimumGap??6;
  const freeRoad=acceleration*(1-Math.pow(speed/Math.max(desiredSpeed,1),4));
  if(!Number.isFinite(gap))return clamp(freeRoad,-6,acceleration);
  const dynamicGap=minimumGap+speed*timeHeadway+(speed*closingSpeed)/(2*Math.sqrt(acceleration*comfortableBrake));
  const interaction=Math.pow(Math.max(0,dynamicGap)/Math.max(gap,1),2);
  return clamp(acceleration*(1-Math.pow(speed/Math.max(desiredSpeed,1),4)-interaction),-6,acceleration);
}

export function isLaneChangeSafe(targetLane,vehicle,vehicles,direction,safety={}){
  const frontRequired=safety.frontGap??26;
  const rearRequired=safety.rearGap??20;
  for(const other of vehicles){
    if(other===vehicle)continue;
    const data=other.userData;
    if(data.direction!==direction||(data.lane!==targetLane&&data.targetLane!==targetLane))continue;
    const gap=Math.abs(other.position.z-vehicle.position.z);
    const otherAhead=direction*(vehicle.position.z-other.position.z)>0;
    const required=otherAhead?frontRequired:rearRequired;
    if(gap<required)return false;
  }
  return true;
}

function laneLeader(vehicle,lane,vehicles,direction){
  let leader=null,gap=Infinity;
  for(const other of vehicles){
    if(other===vehicle)continue;
    const data=other.userData;
    if(data.direction!==direction||(data.lane!==lane&&data.targetLane!==lane))continue;
    const candidate=direction*(vehicle.position.z-other.position.z)-4.2;
    if(candidate<=0)continue;
    if(candidate<gap){gap=candidate;leader=other;}
  }
  return {leader,gap};
}

// Positive score means the candidate lane gives a useful acceleration gain.
export function laneChangeAdvantage(vehicle,targetLane,vehicles,direction){
  if(!isLaneChangeSafe(targetLane,vehicle,vehicles,direction,{
    frontGap:vehicle.userData.frontSafetyGap??26,
    rearGap:vehicle.userData.rearSafetyGap??20
  }))return -Infinity;
  const data=vehicle.userData;
  const current=laneLeader(vehicle,data.lane,vehicles,direction);
  const target=laneLeader(vehicle,targetLane,vehicles,direction);
  const driver={timeHeadway:data.timeHeadway,minimumGap:data.minimumGap};
  const currentClosing=current.leader?data.speed-current.leader.userData.speed:0;
  const targetClosing=target.leader?data.speed-target.leader.userData.speed:0;
  const currentAcceleration=carFollowingAcceleration(data.speed,data.cruiseSpeed,current.gap,currentClosing,driver);
  const targetAcceleration=carFollowingAcceleration(data.speed,data.cruiseSpeed,target.gap,targetClosing,driver);
  return targetAcceleration-currentAcceleration;
}

export function nextLaneChangeDelay(randomValue){
  return 60+clamp(randomValue,0,1)*120;
}
