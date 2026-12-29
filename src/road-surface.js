// Deterministic road defects repeat with the endless highway loop.
export const ROAD_LOOP_LENGTH=2200;
export const ROAD_FEATURES=[
  {distance:180,laneX:-4.875,type:"bump",width:2.6,height:.052},
  {distance:410,laneX:-1.625,type:"pothole",width:2.0,height:-.075},
  {distance:690,laneX:-4.875,type:"rumble",width:3.0,height:.028},
  {distance:990,laneX:-1.625,type:"bump",width:2.5,height:.058},
  {distance:1350,laneX:-4.875,type:"pothole",width:2.0,height:-.068},
  {distance:1740,laneX:-1.625,type:"rumble",width:3.0,height:.03}
];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function sampleRoadSurface(distance,wheelX){
  let height=0,grip=1;
  const loopDistance=((distance%ROAD_LOOP_LENGTH)+ROAD_LOOP_LENGTH)%ROAD_LOOP_LENGTH;
  for(const feature of ROAD_FEATURES){
    const raw=Math.abs(loopDistance-feature.distance);
    const longitudinal=Math.min(raw,ROAD_LOOP_LENGTH-raw);
    const lateral=Math.abs(wheelX-feature.laneX);
    if(longitudinal>=feature.width*.5||lateral>=2.0)continue;
    const along=Math.cos((longitudinal/(feature.width*.5))*Math.PI*.5);
    const across=clamp(1-lateral/2,0,1);
    const influence=along*across;
    height+=feature.height*influence;
    grip=Math.min(grip,feature.type==="pothole"?.78:feature.type==="rumble"?.91:.88);
  }
  return {height:clamp(height,-.09,.07),grip};
}
