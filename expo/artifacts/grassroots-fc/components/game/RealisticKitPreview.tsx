import React, { memo, useCallback, useEffect, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { Image, Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { SvgXml } from 'react-native-svg';
import {
  shirtSvg,
  isBadgeEmblemSymbol,
  shortsSvg,
  socksSvg,
  type Badge,
  type Kit,
} from '@/game/clubIdentity';
import { getKitRenderPlan, type KitRenderPlan } from './kitRenderPlan';
import { shouldUseSvgFallback } from './rendererFallback';
import { ensureSkiaRuntime } from './skiaRuntime';
import { AppText as Text } from './AppText';
import { compact } from '@/constants/colors';
import { badgeEmblemImageSource } from './emblemAssets';

type KitPiece = 'shirt' | 'shortsocks';
type Frame = { width: number; height: number };
export type RendererProps = {
  kit: Kit;
  badge: Badge;
  plan: KitRenderPlan;
  frame: Frame;
  onError: (error: Error) => void;
  onReady: () => void;
  testID?: string;
};
type RendererComponent = React.ComponentType<RendererProps>;
type Props = {
  kit: Kit;
  badge: Badge;
  piece: KitPiece;
  sponsorText?: string;
  testID?: string;
};
type LoadStatus = 'loading' | 'ready' | 'error';

export const RealisticKitPreview = memo(function RealisticKitPreview({
  kit,
  badge,
  piece,
  sponsorText = '',
  testID,
}: Props) {
  const plan = getKitRenderPlan(kit, badge, sponsorText);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [Renderer, setRenderer] = useState<RendererComponent | null>(null);
  const [readyAssetKey, setReadyAssetKey] = useState<string | null>(null);
  const [frame, setFrame] = useState<Frame>({ width: 0, height: 0 });
  const requiresSleeves = plan.patternShapes.some(shape => shape.image === 'shirt-sleeves.png');
  const assetKey = piece === 'shortsocks'
    ? 'shortsocks'
    : `${plan.collarPrefix}:${requiresSleeves ? 'sleeves' : 'standard'}:${plan.sponsorText ? 'sponsor' : 'plain'}`;

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setFrame(previous =>
      previous.width === width && previous.height === height
        ? previous
        : { width, height },
    );
  }, []);

  const handleRendererError = useCallback((renderError: Error) => {
    setError(renderError.message);
    setStatus('error');
  }, []);

  const handleRendererReady = useCallback(() => {
    setReadyAssetKey(assetKey);
  }, [assetKey]);

  useEffect(() => {
    let mounted = true;
    const timeout = setTimeout(() => {
      if (mounted) {
        handleRendererError(new Error('Skia did not finish loading kit artwork in time.'));
      }
    }, 20_000);

    async function initialize() {
      try {
        await ensureSkiaRuntime();
        const module = await import('./SkiaKitCanvas');
        if (!mounted) return;
        setRenderer(() =>
          piece === 'shirt' ? module.SkiaShirtCanvas : module.SkiaShortsSocksCanvas,
        );
        clearTimeout(timeout);
        setStatus('ready');
      } catch (renderError) {
        if (!mounted) return;
        clearTimeout(timeout);
        handleRendererError(
          renderError instanceof Error ? renderError : new Error(String(renderError)),
        );
      }
    }

    void initialize();
    return () => {
      mounted = false;
      clearTimeout(timeout);
    };
  }, [handleRendererError, piece]);

  const resolvedTestID = testID ?? `realistic-${piece}-preview`;
  const artworkReady = readyAssetKey === assetKey;
  const useSvgFallback = shouldUseSvgFallback(Platform.OS, status, artworkReady);
  const canMountRenderer = status === 'ready' && Renderer && frame.width > 0 && frame.height > 0;

  return (
    <View
      testID={resolvedTestID}
      style={styles.preview}
      onLayout={handleLayout}
      accessibilityLabel={piece === 'shirt' ? 'Realistic shirt preview' : 'Realistic shorts and socks preview'}
    >
      {useSvgFallback && !canMountRenderer ? (
        <SvgKitFallback
          piece={piece}
          kit={kit}
          badge={badge}
          sponsor={Boolean(sponsorText)}
          testID={`${resolvedTestID}-svg-fallback`}
        />
      ) : status === 'error' ? (
        <View testID={`${resolvedTestID}-error`} style={styles.message}>
          <Text style={styles.errorText}>Skia failed to load: {error}</Text>
        </View>
      ) : !canMountRenderer ? (
        <View testID={`${resolvedTestID}-loading`} style={styles.message}>
          <Text style={styles.loadingText}>
            {status === 'loading'
              ? 'Loading kit renderer…'
              : !Renderer
                ? 'Kit renderer unavailable.'
                : 'Preparing kit artwork…'}
          </Text>
        </View>
      ) : (
        <>
          <SkiaRendererBoundary onError={handleRendererError}>
            <Renderer
              kit={kit}
              badge={badge}
              plan={plan}
              frame={frame}
              onError={handleRendererError}
              onReady={handleRendererReady}
              testID={piece === 'shirt' ? 'realistic-shirt-canvas' : 'realistic-shortsocks-canvas'}
            />
          </SkiaRendererBoundary>
          {useSvgFallback && Platform.OS === 'web' && (
            <View pointerEvents="none" style={styles.placeholderOverlay}>
              <SvgKitFallback
                piece={piece}
                kit={kit}
                badge={badge}
                sponsor={Boolean(sponsorText)}
                testID={`${resolvedTestID}-svg-fallback`}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}, (previous, next) => {
  if (previous.piece !== next.piece || previous.testID !== next.testID) return false;
  return getKitRenderPlan(previous.kit, previous.badge, previous.sponsorText).key
    === getKitRenderPlan(next.kit, next.badge, next.sponsorText).key;
});

function SvgKitFallback({
  piece,
  kit,
  badge,
  sponsor,
  testID,
}: {
  piece: KitPiece;
  kit: Kit;
  badge: Badge;
  sponsor: boolean;
  testID: string;
}) {
  if (piece === 'shirt') {
    const emblem = isBadgeEmblemSymbol(badge.symbol) ? badgeEmblemImageSource(badge.symbol) : undefined;
    return (
      <View testID={testID} style={styles.fallbackShirt}>
        <SvgXml xml={shirtSvg(kit, { badge, sponsor })} width="100%" height="100%" />
        {emblem && <Image
          pointerEvents="none"
          source={emblem}
          resizeMode="contain"
          style={[styles.fallbackEmblem,{tintColor:badge.metal}]}
        />}
      </View>
    );
  }

  return (
    <View testID={testID} style={styles.fallbackShortsocks}>
      <SvgXml xml={shortsSvg(kit)} width="100%" height="48%" />
      <SvgXml xml={socksSvg(kit)} width="78%" height="48%" />
    </View>
  );
}

class SkiaRendererBoundary extends React.Component<
  { children: ReactNode; onError: (error: Error) => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    this.props.onError(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const styles = StyleSheet.create({
  preview: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackShirt: { width: '100%', height: '100%', position: 'relative' },
  fallbackEmblem: { position: 'absolute', left: '60%', top: '33%', width: '5%', height: '6%' },
  placeholderOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: compact(12),
  },
  fallbackShortsocks: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: compact(4),
  },
  loadingText: {
    color: '#5f6762',
    fontSize: compact(12),
  },
  errorText: {
    color: '#a1263d',
    fontSize: compact(12),
    textAlign: 'center',
  },
});
