import React from 'react';
import { SvgXml } from 'react-native-svg';
import type { Club } from '@/game/types';
import { badgeSvg } from '@/game/clubIdentity';

export function ClubBadge({club,size=32,testID}:{club:Club;size?:number;testID?:string}) {
  if(!club.identity)return null;
  return <SvgXml
    testID={testID}
    accessibilityLabel={`${club.name} badge`}
    xml={badgeSvg(club.identity.badge,size<40)}
    width={size}
    height={size*140/120}
  />;
}
