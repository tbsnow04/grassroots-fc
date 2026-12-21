import React from 'react';
import type { Club } from '@/game/types';
import { compact } from '@/constants/colors';
import { BadgeArtwork } from './BadgeArtwork';

export function ClubBadge({club,size=32,testID}:{club:Club;size?:number;testID?:string}) {
  if(!club.identity)return null;
  const scaledSize=compact(size);
  return <BadgeArtwork
    badge={club.identity.badge}
    width={scaledSize}
    height={scaledSize*140/120}
    small={scaledSize<40}
    testID={testID}
  />;
}
