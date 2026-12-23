import type { ImageSourcePropType } from 'react-native';
import type { GroundStyle } from '@/game/types';

const images:Record<GroundStyle,Record<number,ImageSourcePropType>>={
  Traditional:{
    1:require('../../assets/stadiums/traditional-1.jpg'),2:require('../../assets/stadiums/traditional-2.jpg'),
    3:require('../../assets/stadiums/traditional-3.jpg'),4:require('../../assets/stadiums/traditional-4.jpg'),
    5:require('../../assets/stadiums/traditional-5.jpg'),6:require('../../assets/stadiums/traditional-6.jpg'),
  },
  Industrial:{
    1:require('../../assets/stadiums/industrial-1.jpg'),2:require('../../assets/stadiums/industrial-2.jpg'),
    3:require('../../assets/stadiums/industrial-3.jpg'),4:require('../../assets/stadiums/industrial-4.jpg'),
    5:require('../../assets/stadiums/industrial-5.jpg'),6:require('../../assets/stadiums/industrial-6.jpg'),
  },
  Modern:{
    1:require('../../assets/stadiums/modern-1.jpg'),2:require('../../assets/stadiums/modern-2.jpg'),
    3:require('../../assets/stadiums/modern-3.jpg'),4:require('../../assets/stadiums/modern-4.jpg'),
    5:require('../../assets/stadiums/modern-5.jpg'),6:require('../../assets/stadiums/modern-6.jpg'),
  },
  Coastal:{
    1:require('../../assets/stadiums/coastal-1.jpg'),2:require('../../assets/stadiums/coastal-2.jpg'),
    3:require('../../assets/stadiums/coastal-3.jpg'),4:require('../../assets/stadiums/coastal-4.jpg'),
    5:require('../../assets/stadiums/coastal-5.jpg'),6:require('../../assets/stadiums/coastal-6.jpg'),
  },
  Parkland:{
    1:require('../../assets/stadiums/parkland-1.jpg'),2:require('../../assets/stadiums/parkland-2.jpg'),
    3:require('../../assets/stadiums/parkland-3.jpg'),4:require('../../assets/stadiums/parkland-4.jpg'),
    5:require('../../assets/stadiums/parkland-5.jpg'),6:require('../../assets/stadiums/parkland-6.jpg'),
  },
  City:{
    1:require('../../assets/stadiums/city-1.jpg'),2:require('../../assets/stadiums/city-2.jpg'),
    3:require('../../assets/stadiums/city-3.jpg'),4:require('../../assets/stadiums/city-4.jpg'),
    5:require('../../assets/stadiums/city-5.jpg'),6:require('../../assets/stadiums/city-6.jpg'),
  },
  Hills:{
    1:require('../../assets/stadiums/hills-1.jpg'),2:require('../../assets/stadiums/hills-2.jpg'),
    3:require('../../assets/stadiums/hills-3.jpg'),4:require('../../assets/stadiums/hills-4.jpg'),
    5:require('../../assets/stadiums/hills-5.jpg'),6:require('../../assets/stadiums/hills-6.jpg'),
  },
};
const tallImages:Record<GroundStyle,Record<number,ImageSourcePropType>>={
  Traditional:{
    1:require('../../assets/stadiums-tall/traditional-1.jpg'),2:require('../../assets/stadiums-tall/traditional-2.jpg'),
    3:require('../../assets/stadiums-tall/traditional-3.jpg'),4:require('../../assets/stadiums-tall/traditional-4.jpg'),
    5:require('../../assets/stadiums-tall/traditional-5.jpg'),6:require('../../assets/stadiums-tall/traditional-6.jpg'),
  },
  Industrial:{
    1:require('../../assets/stadiums-tall/industrial-1.jpg'),2:require('../../assets/stadiums-tall/industrial-2.jpg'),
    3:require('../../assets/stadiums-tall/industrial-3.jpg'),4:require('../../assets/stadiums-tall/industrial-4.jpg'),
    5:require('../../assets/stadiums-tall/industrial-5.jpg'),6:require('../../assets/stadiums-tall/industrial-6.jpg'),
  },
  Modern:{
    1:require('../../assets/stadiums-tall/modern-1.jpg'),2:require('../../assets/stadiums-tall/modern-2.jpg'),
    3:require('../../assets/stadiums-tall/modern-3.jpg'),4:require('../../assets/stadiums-tall/modern-4.jpg'),
    5:require('../../assets/stadiums-tall/modern-5.jpg'),6:require('../../assets/stadiums-tall/modern-6.jpg'),
  },
  Coastal:{
    1:require('../../assets/stadiums-tall/coastal-1.jpg'),2:require('../../assets/stadiums-tall/coastal-2.jpg'),
    3:require('../../assets/stadiums-tall/coastal-3.jpg'),4:require('../../assets/stadiums-tall/coastal-4.jpg'),
    5:require('../../assets/stadiums-tall/coastal-5.jpg'),6:require('../../assets/stadiums-tall/coastal-6.jpg'),
  },
  Parkland:{
    1:require('../../assets/stadiums-tall/parkland-1.jpg'),2:require('../../assets/stadiums-tall/parkland-2.jpg'),
    3:require('../../assets/stadiums-tall/parkland-3.jpg'),4:require('../../assets/stadiums-tall/parkland-4.jpg'),
    5:require('../../assets/stadiums-tall/parkland-5.jpg'),6:require('../../assets/stadiums-tall/parkland-6.jpg'),
  },
  City:{
    1:require('../../assets/stadiums-tall/city-1.jpg'),2:require('../../assets/stadiums-tall/city-2.jpg'),
    3:require('../../assets/stadiums-tall/city-3.jpg'),4:require('../../assets/stadiums-tall/city-4.jpg'),
    5:require('../../assets/stadiums-tall/city-5.jpg'),6:require('../../assets/stadiums-tall/city-6.jpg'),
  },
  Hills:{
    1:require('../../assets/stadiums-tall/hills-1.jpg'),2:require('../../assets/stadiums-tall/hills-2.jpg'),
    3:require('../../assets/stadiums-tall/hills-3.jpg'),4:require('../../assets/stadiums-tall/hills-4.jpg'),
    5:require('../../assets/stadiums-tall/hills-5.jpg'),6:require('../../assets/stadiums-tall/hills-6.jpg'),
  },
};
const womenImages:Record<GroundStyle,ImageSourcePropType>={
  Traditional:require('../../assets/stadiums/traditional-women.jpg'),
  Industrial:require('../../assets/stadiums/industrial-women.jpg'),
  Modern:require('../../assets/stadiums/modern-women.jpg'),
  Coastal:require('../../assets/stadiums/coastal-women.jpg'),
  Parkland:require('../../assets/stadiums/parkland-women.jpg'),
  City:require('../../assets/stadiums/city-women.jpg'),
  Hills:require('../../assets/stadiums/hills-women.jpg'),
};

export function stadiumImage(style:GroundStyle,stage:number):ImageSourcePropType {
  return images[style][Math.max(1,Math.min(6,Math.round(stage)))]!;
}
export function tallStadiumImage(style:GroundStyle,stage:number):ImageSourcePropType {
  return tallImages[style][Math.max(1,Math.min(6,Math.round(stage)))]!;
}
export function womensGroundImage(style:GroundStyle):ImageSourcePropType {
  return womenImages[style];
}
