import {
  badgeSvg,
  type Badge,
  type Collar,
  type Kit,
  type Pattern,
} from '@/game/clubIdentity';
import { halftoneDotGrid, oklabGradientStops } from '@/game/colorMath';

export type PatternShape = {
  rect?: [number, number, number, number];
  poly?: [number, number][];
  image?: string;
  gradient?: [number, number, number, number];
  gradientBand?: [number, number];
};

export { oklabGradientStops };
export { halftoneDotGrid };

type KitTemplateSpec = {
  patterns: Record<Pattern, PatternShape[]>;
  collarFiles: Record<Collar, string>;
  badge: { x: number; y: number; width: number };
  sponsor: { centerX: number; centerY: number; maxWidth: number };
  crop: {
    shirt: [number, number, number, number];
    shortsocks: [number, number, number, number];
  };
};

export const KIT_TEMPLATE_SIZE = 1024;
export const KIT_TEMPLATE_SPEC = require('../../assets/kit-templates/kit-spec.json') as KitTemplateSpec;

export type KitRenderPlan = {
  key: string;
  collarPrefix: string;
  patternShapes: PatternShape[];
  badgeMarkup: string;
  sponsorText: string;
  sponsorColor: string;
  sponsorOutlineColor: string;
};

const SPONSOR_WHITE = '#ffffff';
const SPONSOR_NEAR_BLACK = '#1b1b1d';
const MAX_CACHED_KIT_PLANS = 48;
const renderPlanCache = new Map<string, KitRenderPlan>();

function relativeLuminance(hex: string): number {
  const raw = hex.trim().replace(/^#/, '');
  const expanded = raw.length === 3 ? raw.split('').map(char => `${char}${char}`).join('') : raw;
  if (!/^[\da-f]{6}$/i.test(expanded)) {
    throw new Error(`Expected a six-digit hex kit colour, received "${hex}".`);
  }
  const [red, green, blue] = [0, 2, 4].map(offset => {
    const channel = Number.parseInt(expanded.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
}

function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)]
    .sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

export function sponsorInkForMain(main: string): { color: string; outlineColor: string } {
  const useWhite = contrastRatio(main, SPONSOR_WHITE) >= contrastRatio(main, SPONSOR_NEAR_BLACK);
  return useWhite
    ? { color: SPONSOR_WHITE, outlineColor: SPONSOR_NEAR_BLACK }
    : { color: SPONSOR_NEAR_BLACK, outlineColor: SPONSOR_WHITE };
}

function renderKey(kit: Kit, badge: Badge, sponsorText: string): string {
  return JSON.stringify([
    kit.pattern, kit.main, kit.second, kit.trim, kit.collar,
    kit.shorts, kit.socks, kit.sockBand,
    badge.shape, badge.symbol, badge.background, badge.field,
    badge.second, badge.metal, badge.name, badge.est ?? '',
    sponsorText,
  ]);
}

/** Reuses immutable layer plans for a kit-and-badge combination across screens. */
export function getKitRenderPlan(
  kit: Kit,
  badge: Badge,
  sponsorText = '',
): KitRenderPlan {
  const key = renderKey(kit, badge, sponsorText);
  const cached = renderPlanCache.get(key);
  if (cached) return cached;
  const sponsorInk = sponsorInkForMain(kit.main);

  const plan: KitRenderPlan = Object.freeze({
    key,
    collarPrefix: KIT_TEMPLATE_SPEC.collarFiles[kit.collar],
    patternShapes: KIT_TEMPLATE_SPEC.patterns[kit.pattern],
    badgeMarkup: badgeSvg(badge, true),
    sponsorText: sponsorText.trim(),
    sponsorColor: sponsorInk.color,
    sponsorOutlineColor: sponsorInk.outlineColor,
  });

  if (renderPlanCache.size >= MAX_CACHED_KIT_PLANS) {
    const oldestKey = renderPlanCache.keys().next().value;
    if (oldestKey !== undefined) renderPlanCache.delete(oldestKey);
  }
  renderPlanCache.set(key, plan);
  return plan;
}
