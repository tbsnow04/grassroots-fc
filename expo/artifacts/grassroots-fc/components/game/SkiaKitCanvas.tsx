import React, { memo, useEffect, useMemo } from 'react';
import {
  Canvas,
  Circle,
  Group,
  Image as SkiaImage,
  LinearGradient,
  Mask,
  Path,
  Rect,
  Skia,
  Text as SkiaText,
  useFont,
  useImage,
  vec,
} from '@shopify/react-native-skia';
import { Inter_700Bold } from '@expo-google-fonts/inter';
import { Image as NativeImage, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { G, Svg, SvgXml } from 'react-native-svg';
import { isBadgeEmblemSymbol, type Badge, type Kit } from '@/game/clubIdentity';
import { getKitRenderPlan, KIT_TEMPLATE_SIZE, KIT_TEMPLATE_SPEC } from './kitRenderPlan';
import { halftoneDotGrid, type KitRenderPlan, type PatternShape } from './kitRenderPlan';
import type { RendererProps } from './RealisticKitPreview';
import { badgeEmblemImageSource } from './emblemAssets';

const collarSources = {
  crew: {
    mask: require('../../assets/kit-templates/crew-mask.png'),
    shade: require('../../assets/kit-templates/crew-shade.png'),
    highlight: require('../../assets/kit-templates/crew-highlight.png'),
    neckInside: require('../../assets/kit-templates/crew-neckinside.png'),
    neckband: require('../../assets/kit-templates/crew-neckband.png'),
  },
  vneck: {
    mask: require('../../assets/kit-templates/vneck-mask.png'),
    shade: require('../../assets/kit-templates/vneck-shade.png'),
    highlight: require('../../assets/kit-templates/vneck-highlight.png'),
    neckInside: require('../../assets/kit-templates/vneck-neckinside.png'),
    neckband: require('../../assets/kit-templates/vneck-neckband.png'),
  },
  collar: {
    mask: require('../../assets/kit-templates/collar-mask.png'),
    shade: require('../../assets/kit-templates/collar-shade.png'),
    highlight: require('../../assets/kit-templates/collar-highlight.png'),
    neckInside: require('../../assets/kit-templates/collar-neckinside.png'),
    neckband: require('../../assets/kit-templates/collar-neckband.png'),
  },
} as const;

const shirtCuffsSource = require('../../assets/kit-templates/shirt-cuffs.png');
const shirtSleevesSource = require('../../assets/kit-templates/shirt-sleeves.png');
const shortsSocksSources = {
  mask: require('../../assets/kit-templates/shortsocks-mask.png'),
  shortsArea: require('../../assets/kit-templates/shortsocks-shortsarea.png'),
  sideStripes: require('../../assets/kit-templates/shortsocks-sidestripes.png'),
  sockBand: require('../../assets/kit-templates/shortsocks-sockband.png'),
  shade: require('../../assets/kit-templates/shortsocks-shade.png'),
  highlight: require('../../assets/kit-templates/shortsocks-highlight.png'),
} as const;

const TEMPLATE_BOUNDS = {
  x: 0,
  y: 0,
  width: KIT_TEMPLATE_SIZE,
  height: KIT_TEMPLATE_SIZE,
};

function TemplateViewport({
  frame,
  crop,
  children,
  badgeOverlay,
  badgeEmblem,
  testID,
}: {
  frame: { width: number; height: number };
  crop: [number, number, number, number];
  children: React.ReactNode;
  badgeOverlay?: React.ReactNode;
  badgeEmblem?: { source: ImageSourcePropType; color: string; x: number; y: number; size: number };
  testID: string;
}) {
  const [cropX, cropY, cropWidth, cropHeight] = crop;
  const scale = Math.min(frame.width / cropWidth, frame.height / cropHeight);
  const templateSize = KIT_TEMPLATE_SIZE * scale;
  const left = (frame.width - cropWidth * scale) / 2 - cropX * scale;
  const top = (frame.height - cropHeight * scale) / 2 - cropY * scale;

  if (!Number.isFinite(scale) || scale <= 0) return null;

  return (
    <View
      testID={testID}
      style={{ width: frame.width, height: frame.height, overflow: 'hidden' }}
    >
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left,
          top,
          width: templateSize,
          height: templateSize,
        }}
      >
        <Canvas style={{ width: templateSize, height: templateSize }}>
          <Group transform={[{ scale }]}>{children}</Group>
        </Canvas>
        {badgeOverlay && (
          <Svg
            pointerEvents="none"
            width={templateSize}
            height={templateSize}
            viewBox={`0 0 ${KIT_TEMPLATE_SIZE} ${KIT_TEMPLATE_SIZE}`}
            style={StyleSheet.absoluteFill}
          >
            {badgeOverlay}
          </Svg>
        )}
        {badgeEmblem && (
          <NativeImage
            pointerEvents="none"
            source={badgeEmblem.source}
            resizeMode="contain"
            style={{
              position: 'absolute',
              left: badgeEmblem.x * scale,
              top: badgeEmblem.y * scale,
              width: badgeEmblem.size * scale,
              height: badgeEmblem.size * scale,
              tintColor: badgeEmblem.color,
            }}
          />
        )}
      </View>
    </View>
  );
}

function tintMask(image: ReturnType<typeof useImage>, color: string) {
  if (!image) return null;
  return (
    <Mask
      mode="alpha"
      mask={
        <SkiaImage
          image={image}
          x={TEMPLATE_BOUNDS.x}
          y={TEMPLATE_BOUNDS.y}
          width={TEMPLATE_BOUNDS.width}
          height={TEMPLATE_BOUNDS.height}
          fit="fill"
        />
      }
    >
      <Rect
        x={TEMPLATE_BOUNDS.x}
        y={TEMPLATE_BOUNDS.y}
        width={TEMPLATE_BOUNDS.width}
        height={TEMPLATE_BOUNDS.height}
        color={color}
      />
    </Mask>
  );
}

function patternElement(
  shape: PatternShape,
  index: number,
  color: string,
  mainColor: string,
  sleevesMask: ReturnType<typeof useImage>,
) {
  if (shape.gradient) {
    const [x, y, width, height] = shape.gradient;
    if(shape.gradientBand) {
      const [,end]=shape.gradientBand;
      const dots=halftoneDotGrid(width,height,shape.gradientBand);
      return (
        <Group key={`halftone-${index}`}>
          <Rect x={x} y={y+height*end} width={width} height={height*(1-end)} color={color}/>
          {dots.map((dot,dotIndex)=><Circle key={`dot-${index}-${dotIndex}`}
            cx={x+dot.x} cy={y+dot.y} r={dot.radius} color={color}/>)}
        </Group>
      );
    }
    return (
      <Rect key={`gradient-${index}`} x={x} y={y} width={width} height={height}>
        <LinearGradient
          start={vec(x + width / 2, y)}
          end={vec(x + width / 2, y + height)}
          colors={[mainColor,color]}
        />
      </Rect>
    );
  }
  if (shape.rect) {
    const [x, y, width, height] = shape.rect;
    return <Rect key={`rect-${index}`} x={x} y={y} width={width} height={height} color={color} />;
  }
  if (shape.poly) {
    const pathData = shape.poly
      .map(([x, y], pointIndex) => `${pointIndex === 0 ? 'M' : 'L'}${x} ${y}`)
      .join(' ') + ' Z';
    const path = Skia.Path.MakeFromSVGString(pathData);
    if (!path) return null;
    return <Path key={`poly-${index}`} path={path} color={color} />;
  }
  if (shape.image === 'shirt-sleeves.png') {
    return <React.Fragment key={`image-${index}`}>{tintMask(sleevesMask, color)}</React.Fragment>;
  }
  return null;
}

function useArtworkTimeout(ready: boolean, onError: (error: Error) => void) {
  useEffect(() => {
    if (ready) return;
    const timeout = setTimeout(
      () => onError(new Error('One or more kit template images failed to load.')),
      20_000,
    );
    return () => clearTimeout(timeout);
  }, [onError, ready]);
}

function SkiaShirtCanvasComponent({
  kit,
  badge,
  plan,
  frame,
  onError,
  onReady,
  testID = 'realistic-shirt-canvas',
}: RendererProps) {
  const collar = collarSources[plan.collarPrefix as keyof typeof collarSources];
  const shirtMask = useImage(collar.mask, onError);
  const shade = useImage(collar.shade, onError);
  const highlight = useImage(collar.highlight, onError);
  const neckInside = useImage(collar.neckInside, onError);
  const neckband = useImage(collar.neckband, onError);
  const cuffs = useImage(shirtCuffsSource, onError);
  const sleevesMask = useImage(shirtSleevesSource, onError);
  const sponsorFont = useFont(Inter_700Bold, 40, onError);
  const requiresSleeves = plan.patternShapes.some(shape => shape.image === 'shirt-sleeves.png');
  const ready = [shirtMask, shade, highlight, neckInside, neckband, cuffs].every(Boolean)
    && (!requiresSleeves || Boolean(sleevesMask))
    && (!plan.sponsorText || Boolean(sponsorFont));
  useArtworkTimeout(ready, onError);
  useEffect(() => {
    if (ready) onReady();
  }, [onReady, ready]);

  const patternLayers = useMemo(
    () => plan.patternShapes.map((shape, index) => patternElement(shape, index, kit.second, kit.main, sleevesMask)),
    [kit.main, kit.second, plan, sleevesMask],
  );
  const sponsorMetrics = sponsorFont?.measureText(plan.sponsorText);
  const sponsorWidth = Math.min(
    sponsorMetrics?.width ?? 0,
    KIT_TEMPLATE_SPEC.sponsor.maxWidth,
  );
  const sponsorX = KIT_TEMPLATE_SPEC.sponsor.centerX - sponsorWidth / 2;
  const badgeHeight = KIT_TEMPLATE_SPEC.badge.width * (140 / 120);
  const badgeOverlay = (
    <G transform={`translate(${KIT_TEMPLATE_SPEC.badge.x} ${KIT_TEMPLATE_SPEC.badge.y})`}>
      <SvgXml
        xml={plan.badgeMarkup}
        width={KIT_TEMPLATE_SPEC.badge.width}
        height={badgeHeight}
      />
    </G>
  );
  const emblemSource = isBadgeEmblemSymbol(badge.symbol) ? badgeEmblemImageSource(badge.symbol) : undefined;
  const badgeEmblem = emblemSource ? {
    source: emblemSource,
    color: badge.metal,
    x: KIT_TEMPLATE_SPEC.badge.x + KIT_TEMPLATE_SPEC.badge.width * 0.25,
    y: KIT_TEMPLATE_SPEC.badge.y + KIT_TEMPLATE_SPEC.badge.width * (70 / 120 - 0.25),
    size: KIT_TEMPLATE_SPEC.badge.width * 0.5,
  } : undefined;

  if (!ready || !shirtMask || !shade || !highlight || !neckInside || !neckband || !cuffs) {
    return <View testID={`${testID}-loading`} style={styles.loading} />;
  }

  return (
    <TemplateViewport
      frame={frame}
      crop={KIT_TEMPLATE_SPEC.crop.shirt}
      badgeOverlay={badgeOverlay}
      badgeEmblem={badgeEmblem}
      testID={testID}
    >
      <Mask
        mode="alpha"
        mask={
          <SkiaImage
            image={shirtMask}
            x={0}
            y={0}
            width={KIT_TEMPLATE_SIZE}
            height={KIT_TEMPLATE_SIZE}
            fit="fill"
          />
        }
      >
        <>
          <Rect x={0} y={0} width={KIT_TEMPLATE_SIZE} height={KIT_TEMPLATE_SIZE} color={kit.main} />
          {patternLayers}
          {tintMask(neckInside, kit.main)}
          {tintMask(neckband, kit.trim)}
          {tintMask(cuffs, kit.trim)}
          {plan.sponsorText && sponsorFont ? (
            <>
              <SkiaText
                x={sponsorX}
                y={KIT_TEMPLATE_SPEC.sponsor.centerY + 12}
                text={plan.sponsorText}
                font={sponsorFont}
                color={plan.sponsorOutlineColor}
                style="stroke"
                strokeWidth={5}
                strokeJoin="round"
              />
              <SkiaText
                x={sponsorX}
                y={KIT_TEMPLATE_SPEC.sponsor.centerY + 12}
                text={plan.sponsorText}
                font={sponsorFont}
                color={plan.sponsorColor}
              />
            </>
          ) : null}
          <Group blendMode="multiply">
            <SkiaImage
              image={shade}
              x={0}
              y={0}
              width={KIT_TEMPLATE_SIZE}
              height={KIT_TEMPLATE_SIZE}
              fit="fill"
            />
          </Group>
          <SkiaImage
            image={highlight}
            x={0}
            y={0}
            width={KIT_TEMPLATE_SIZE}
            height={KIT_TEMPLATE_SIZE}
            fit="fill"
          />
        </>
      </Mask>
    </TemplateViewport>
  );
}

function SkiaShortsSocksCanvasComponent({
  kit,
  frame,
  onError,
  onReady,
  testID = 'realistic-shortsocks-canvas',
}: RendererProps) {
  const mask = useImage(shortsSocksSources.mask, onError);
  const shortsArea = useImage(shortsSocksSources.shortsArea, onError);
  const sideStripes = useImage(shortsSocksSources.sideStripes, onError);
  const sockBand = useImage(shortsSocksSources.sockBand, onError);
  const shade = useImage(shortsSocksSources.shade, onError);
  const highlight = useImage(shortsSocksSources.highlight, onError);
  const ready = [mask, shortsArea, sideStripes, sockBand, shade, highlight].every(Boolean);
  useArtworkTimeout(ready, onError);
  useEffect(() => {
    if (ready) onReady();
  }, [onReady, ready]);

  if (!ready || !mask || !shortsArea || !sideStripes || !sockBand || !shade || !highlight) {
    return <View testID={`${testID}-loading`} style={styles.loading} />;
  }

  return (
    <TemplateViewport
      frame={frame}
      crop={KIT_TEMPLATE_SPEC.crop.shortsocks}
      testID={testID}
    >
      <Mask
        mode="alpha"
        mask={
          <SkiaImage
            image={mask}
            x={0}
            y={0}
            width={KIT_TEMPLATE_SIZE}
            height={KIT_TEMPLATE_SIZE}
            fit="fill"
          />
        }
      >
        <>
          <Rect x={0} y={0} width={KIT_TEMPLATE_SIZE} height={KIT_TEMPLATE_SIZE} color={kit.socks} />
          {tintMask(shortsArea, kit.shorts)}
          {tintMask(sideStripes, kit.trim)}
          {tintMask(sockBand, kit.sockBand)}
          <Group blendMode="multiply">
            <SkiaImage
              image={shade}
              x={0}
              y={0}
              width={KIT_TEMPLATE_SIZE}
              height={KIT_TEMPLATE_SIZE}
              fit="fill"
            />
          </Group>
          <SkiaImage
            image={highlight}
            x={0}
            y={0}
            width={KIT_TEMPLATE_SIZE}
            height={KIT_TEMPLATE_SIZE}
            fit="fill"
          />
        </>
      </Mask>
    </TemplateViewport>
  );
}

function sameRendererInputs(previous: RendererProps, next: RendererProps): boolean {
  return previous.plan.key === next.plan.key
    && previous.frame.width === next.frame.width
    && previous.frame.height === next.frame.height
    && previous.testID === next.testID;
}

export const SkiaShirtCanvas = memo(SkiaShirtCanvasComponent, sameRendererInputs);
export const SkiaShortsSocksCanvas = memo(SkiaShortsSocksCanvasComponent, sameRendererInputs);

const styles = StyleSheet.create({
  loading: {
    ...StyleSheet.absoluteFill,
  },
});
