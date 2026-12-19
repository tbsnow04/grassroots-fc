import React from 'react';
import { SvgXml } from 'react-native-svg';
import type { Club } from '@/game/types';
import { badgeSvg } from '@/game/clubIdentity';
import { compact } from '@/constants/colors';

export function ClubBadge({club,size=32,testID}:{club:Club;size?:number;testID?:string}) {
  if(!club.identity)return null;
  const scaledSize=compact(size);
  return <SvgXml
    testID={testID}
    accessibilityLabel={`${club.name} badge`}
    xml={badgeSvg(club.identity.badge,scaledSize<40)}
    width={scaledSize}
    height={scaledSize*140/120}
  />;
}
