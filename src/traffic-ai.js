import { GAME_SETTINGS } from "./game-settings.js";
// IDM following and MOBIL-inspired safe lane choice for the existing four-lane/two-way world.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function carFollowingAcceleration(speed,desiredSpeed,gap=Infinity,closingSpeed=0,driver={}){
  const a=driver.acceleration??GAME_SETTINGS.traffic.idmAccelerationMps2, b=driver.comfortableBrake??GAME_SETTINGS.traffic.idmComfortableBrakeMps2;
  const T=driver.timeHeadway??GAME_SETTINGS.traffic.idmTimeHeadwaySeconds, s0=driver.minimumGap??GAME_SETTINGS.traffic.idmMinimumGapMeters;
  const free=a*(1-Math.pow(speed/Math.max(desiredSpeed,.1),4));
  if(!Number.isFinite(gap))return clamp(free,-8,a);
  const wanted=s0+Math.max(0,speed*T+(speed*closingSpeed)/(2*Math.sqrt(a*b)));
  return clamp(a*(1-Math.pow(speed/Math.max(desiredSpeed,.1),4)-Math.pow(wanted/Math.max(gap,.1),2)),-GAME_SETTINGS.traffic.idmMaximumBrakeMps2,a);
}
function nearest(vehicle,lane,vehicles,direction){
  let ahead=null,behind=null,front=Infinity,rear=Infinity;
  for(const other of vehicles){
    if(other===vehicle)continue;
    const d=other.userData;
    if(d.direction!==direction||(d.lane!==lane&&d.targetLane!==lane))continue;
    const delta=direction*(vehicle.position.z-other.position.z);
    if(delta>0&&delta<front){front=delta;ahead=other;}
    if(delta<0&&-delta<rear){rear=-delta;behind=other;}
  }
  return {ahead,behind,front,rear};
}
export function isLaneChangeSafe(targetLane,vehicle,vehicles,direction,safety={}){
  const {ahead,behind,front,rear}=nearest(vehicle,targetLane,vehicles,direction);
  if(ahead&&front<(safety.frontGap??26))return false;
  if(behind&&rear<(safety.rearGap??20))return false;
  return true;
}
export function laneChangeAdvantage(vehicle,targetLane,vehicles,direction){
  if(!isLaneChangeSafe(targetLane,vehicle,vehicles,direction))return -Infinity;
  const data=vehicle.userData,cur=nearest(vehicle,data.lane,vehicles,direction),next=nearest(vehicle,targetLane,vehicles,direction);
  const driver={timeHeadway:data.timeHeadway??1.6,minimumGap:data.minimumGap??2,acceleration:1.5,comfortableBrake:2.5};
  const ownNow=carFollowingAcceleration(data.speed,data.cruiseSpeed,cur.front,cur.ahead?data.speed-cur.ahead.userData.speed:0,driver);
  const ownNext=carFollowingAcceleration(data.speed,data.cruiseSpeed,next.front,next.ahead?data.speed-next.ahead.userData.speed:0,driver);
  // MOBIL politeness term: penalize a move that makes the new follower brake hard.
  let followerPenalty=0;
  if(next.behind){
    const f=next.behind.userData;
    const gap=next.rear-4;
    const after=carFollowingAcceleration(f.speed,f.cruiseSpeed,gap,f.speed-data.speed,driver);
    if(after < -GAME_SETTINGS.traffic.mobilSafeFollowerBrakeMps2)return -Infinity;
    followerPenalty=Math.max(0,-after)*GAME_SETTINGS.traffic.mobilPoliteness;
  }
  return ownNext-ownNow-followerPenalty;
}
export function nextLaneChangeDelay(randomValue=0.5){
  const normalized=clamp(Number.isFinite(randomValue)?randomValue:0.5,0,1);
  return 60+normalized*120;
}
