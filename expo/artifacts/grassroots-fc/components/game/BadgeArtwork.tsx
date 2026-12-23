import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { badgeSvg, COLOURS, isBadgeEmblemSymbol } from '@/game/clubIdentity';
import type { Badge } from '@/game/clubIdentity';
import { badgeEmblemImageSource } from './emblemAssets';

export function BadgeArtwork({
  badge,
  width,
  height,
  small = false,
  testID,
}: {
  badge: Badge;
  width: number;
  height: number;
  small?: boolean;
  testID?: string;
}) {
  const emblem = isBadgeEmblemSymbol(badge.symbol) ? badgeEmblemImageSource(badge.symbol) : undefined;
  const emblemLayout=small
    ?styles.smallEmblem
    :badge.shape==='roundel'
      ?styles.roundelEmblem
      :badge.shape==='crest'
        ?styles.crestEmblem
        :styles.emblem;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${badge.name} badge`}
      style={[styles.frame, { width, height }]}
    >
      <SvgXml pointerEvents="none" xml={badgeSvg(badge, small)} width="100%" height="100%" />
      {emblem && (
        <Image
          pointerEvents="none"
          source={emblem}
          resizeMode="contain"
          style={[emblemLayout, { tintColor: badge.shape==='roundel'?COLOURS.navy:badge.metal }]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    position: 'relative',
  },
  emblem: {
    position: 'absolute',
    left: '20%',
    top: '18%',
    width: '60%',
    height: '50%',
  },
  crestEmblem: {
    position: 'absolute',
    left: '22%',
    top: '19%',
    width: '56%',
    height: '38%',
  },
  roundelEmblem: {
    position: 'absolute',
    left: '27%',
    top: '22.5%',
    width: '46%',
    height: '55%',
  },
  smallEmblem: {
    position: 'absolute',
    left: '22%',
    top: '22%',
    width: '56%',
    height: '45%',
  },
});
