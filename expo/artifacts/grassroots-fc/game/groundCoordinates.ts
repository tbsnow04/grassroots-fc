import type { GroundStyle } from './types';

export type WideGroundCoordinate={x:number;y:number};
export const WIDE_GROUND_COORDINATES:Record<GroundStyle,{
  trainingPitch:WideGroundCoordinate;
  academy:WideGroundCoordinate;
  indoorTraining:WideGroundCoordinate;
}> = {
  Traditional:{trainingPitch:{x:72,y:22},academy:{x:82,y:57},indoorTraining:{x:64,y:20}},
  Industrial:{trainingPitch:{x:75,y:28},academy:{x:93,y:45},indoorTraining:{x:73,y:19}},
  Modern:{trainingPitch:{x:80,y:28},academy:{x:88,y:33},indoorTraining:{x:73,y:20}},
  Coastal:{trainingPitch:{x:80,y:30},academy:{x:90,y:36},indoorTraining:{x:70,y:21}},
  Parkland:{trainingPitch:{x:75,y:30},academy:{x:93,y:37},indoorTraining:{x:73,y:21}},
  City:{trainingPitch:{x:85,y:38},academy:{x:93,y:47},indoorTraining:{x:72,y:30}},
  Hills:{trainingPitch:{x:80,y:42},academy:{x:65,y:43},indoorTraining:{x:75,y:36}},
};

type GroundImageBand={bandTopPct:number;bandBottomPct:number};
const manifest=require('../assets/stadiums-tall/manifest.json') as {
  styles:Record<Lowercase<GroundStyle>,GroundImageBand>;
};
function band(style:GroundStyle):GroundImageBand {
  return manifest.styles[style.toLocaleLowerCase('en-GB') as Lowercase<GroundStyle>];
}
export function wideYToTall(style:GroundStyle,wideY:number):number {
  const {bandTopPct,bandBottomPct}=band(style);
  return bandTopPct+wideY*(bandBottomPct-bandTopPct)/100;
}
export function tallYToWide(style:GroundStyle,tallY:number):number {
  const {bandTopPct,bandBottomPct}=band(style);
  return (tallY-bandTopPct)*100/(bandBottomPct-bandTopPct);
}
