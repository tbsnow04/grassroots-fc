import {
  badgeSvg,
  type Badge,
  type Collar,
  type Kit,
  type Pattern,
} from '@/game/clubIdentity';

export type PatternShape = {
  rect?: [number, number, number, number];
  poly?: [number, number][];
  image?: string;
};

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
};

const MAX_CACHED_KIT_PLANS = 48;
const renderPlanCache = new Map<string, KitRenderPlan>();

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

  const plan: KitRenderPlan = Object.freeze({
    key,
    collarPrefix: KIT_TEMPLATE_SPEC.collarFiles[kit.collar],
    patternShapes: KIT_TEMPLATE_SPEC.patterns[kit.pattern],
    badgeMarkup: badgeSvg(badge, true),
    sponsorText: sponsorText.trim(),
  });

  if (renderPlanCache.size >= MAX_CACHED_KIT_PLANS) {
    const oldestKey = renderPlanCache.keys().next().value;
    if (oldestKey !== undefined) renderPlanCache.delete(oldestKey);
  }
  renderPlanCache.set(key, plan);
  return plan;
}
