import test from "node:test";
import assert from "node:assert/strict";
import { ROAD_LOOP_LENGTH, sampleRoadSurface } from "../src/road-surface.js";

test("road surface is smooth away from marked defects",()=>{
  const sample=sampleRoadSurface(40,-4.875);
  assert.equal(sample.height,0);
  assert.equal(sample.grip,1);
});
test("bumps add suspension input and reduce local grip",()=>{
  const sample=sampleRoadSurface(180,-4.875);
  assert.ok(sample.height>0.04);
  assert.ok(sample.grip<1);
});
test("potholes drop the wheel and apply a stronger grip penalty",()=>{
  const sample=sampleRoadSurface(410,-1.625);
  assert.ok(sample.height<-.06);
  assert.ok(sample.grip<=.78);
});
test("road features repeat consistently after one world loop",()=>{
  assert.deepEqual(sampleRoadSurface(180,-4.875),sampleRoadSurface(180+ROAD_LOOP_LENGTH,-4.875));
});
test("adjacent lanes are not strongly affected by a lane-specific defect",()=>{
  const sample=sampleRoadSurface(180,1.625);
  assert.equal(sample.height,0);
  assert.equal(sample.grip,1);
});
