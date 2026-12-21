import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { badgeSvg, isBadgeEmblemSymbol } from '@/game/clubIdentity';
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
          style={[small ? styles.smallEmblem : styles.emblem, { tintColor: badge.metal }]}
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
    left: '31%',
    top: '25%',
    width: '38%',
    height: '30%',
  },
  smallEmblem: {
    position: 'absolute',
    left: '25%',
    top: '28%',
    width: '50%',
    height: '40%',
  },
});
