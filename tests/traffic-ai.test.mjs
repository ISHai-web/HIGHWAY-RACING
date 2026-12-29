import test from "node:test";
import assert from "node:assert/strict";
import { carFollowingAcceleration, isLaneChangeSafe, laneChangeAdvantage, nextLaneChangeDelay } from "../src/traffic-ai.js";

const vehicle=(lane,z,direction=1)=>({position:{z},userData:{lane,direction}});

test("traffic accelerates toward its cruise speed on an open road",()=>{
  assert.ok(carFollowingAcceleration(12,28)>0);
});
test("traffic brakes when the gap to a slower lead car becomes unsafe",()=>{
  const acceleration=carFollowingAcceleration(27,30,12,8);
  assert.ok(acceleration<0,"short closing gap should produce braking");
});
test("lane change is rejected when a vehicle is too close ahead",()=>{
  const self=vehicle(0,-100),front=vehicle(1,-125);
  assert.equal(isLaneChangeSafe(1,self,[self,front],1),false);
});
test("lane change is rejected when a vehicle is too close behind",()=>{
  const self=vehicle(0,-100),rear=vehicle(1,-82);
  assert.equal(isLaneChangeSafe(1,self,[self,rear],1),false);
});
test("lane change is allowed when the target lane has safe gaps",()=>{
  const self=vehicle(0,-100),front=vehicle(1,-150),rear=vehicle(1,-65);
  assert.equal(isLaneChangeSafe(1,self,[self,front,rear],1),true);
});
test("opposing traffic does not block a same-direction lane-change check",()=>{
  const self=vehicle(0,-100),opposing=vehicle(1,-102,-1);
  assert.equal(isLaneChangeSafe(1,self,[self,opposing],1),true);
});

test("lane selection prefers a clear lane when the current lane is blocked",()=>{
  const self=vehicle(0,-100);
  self.userData.speed=25;self.userData.cruiseSpeed=30;self.userData.timeHeadway=1.3;self.userData.minimumGap=6;
  const slow=vehicle(0,-125);slow.userData.speed=8;
  assert.ok(laneChangeAdvantage(self,1,[self,slow],1)>.28);
});
test("lane selection rejects an unsafe target even when it looks faster",()=>{
  const self=vehicle(0,-100);
  self.userData.speed=25;self.userData.cruiseSpeed=30;
  const slow=vehicle(0,-125);slow.userData.speed=8;
  const rear=vehicle(1,-85);rear.userData.speed=30;
  assert.equal(laneChangeAdvantage(self,1,[self,slow,rear],1),-Infinity);
});

test("oncoming traffic uses its own forward and rear safety directions",()=>{
  const self=vehicle(2,-100,-1),front=vehicle(3,-75,-1),rear=vehicle(3,-115,-1);
  assert.equal(isLaneChangeSafe(3,self,[self,front],-1),false);
  assert.equal(isLaneChangeSafe(3,self,[self,rear],-1),false);
});
test("traffic lane-change timing is randomized between one and three minutes",()=>{
  assert.equal(nextLaneChangeDelay(0),60);
  assert.equal(nextLaneChangeDelay(.5),120);
  assert.equal(nextLaneChangeDelay(1),180);
});
