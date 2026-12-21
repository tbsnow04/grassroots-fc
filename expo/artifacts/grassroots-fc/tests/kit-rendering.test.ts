import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_BADGE,
  DEFAULT_HOME_KIT,
} from '../game/clubCreation';
import { COLLARS, COLOURS, PATTERNS } from '../game/clubIdentity';
import { getKitRenderPlan, KIT_TEMPLATE_SPEC, sponsorInkForMain } from '../components/game/kitRenderPlan';
import { shouldUseSvgFallback } from '../components/game/rendererFallback';
import { emblemTileBackground, oklabChroma, oklabGradientStops } from '../game/colorMath';

test('realistic kit plans use the supplied pattern and collar templates', () => {
  for (const pattern of PATTERNS) {
    const plan = getKitRenderPlan(
      { ...DEFAULT_HOME_KIT, pattern },
      DEFAULT_BADGE,
    );
    assert.deepEqual(plan.patternShapes, KIT_TEMPLATE_SPEC.patterns[pattern]);
    assert.equal(plan.collarPrefix, KIT_TEMPLATE_SPEC.collarFiles[DEFAULT_HOME_KIT.collar]);
    assert.ok(plan.badgeMarkup.includes('<svg'));
  }

  const sleevesPlan = getKitRenderPlan(
    { ...DEFAULT_HOME_KIT, pattern: 'sleeves' },
    DEFAULT_BADGE,
  );
  assert.equal(sleevesPlan.patternShapes[0]?.image, 'shirt-sleeves.png');

  for (const pattern of [
    'centre-stripe','checks','diagonal-stripes','thin-hoops','shoulder-yoke','side-panels','gradient-fade',
  ] as const) {
    const shapes = KIT_TEMPLATE_SPEC.patterns[pattern];
    assert.ok(shapes.length > 0, `${pattern} has no template shapes`);
  }
  assert.deepEqual(KIT_TEMPLATE_SPEC.patterns['gradient-fade'][0]?.gradient, [0, 0, 1024, 1024]);
  assert.deepEqual(KIT_TEMPLATE_SPEC.patterns['gradient-fade'][0]?.gradientBand, [0.5, 0.8]);

  for (const collar of COLLARS) {
    const plan = getKitRenderPlan({ ...DEFAULT_HOME_KIT, collar }, DEFAULT_BADGE);
    assert.equal(plan.collarPrefix, KIT_TEMPLATE_SPEC.collarFiles[collar]);
  }
});

test('gradient fade keeps a solid main section and blends through OKLab stops', () => {
  const stops = oklabGradientStops('#1c2f5e', '#e8a93a');
  assert.equal(stops[0]?.position, 0);
  assert.equal(stops[1]?.position, 0.5);
  assert.equal(stops[1]?.color, '#1c2f5e');
  assert.equal(stops.at(-2)?.position, 0.8);
  assert.equal(stops.at(-2)?.color, '#e8a93a');
  assert.equal(stops.at(-1)?.position, 1);
  assert.equal(stops.length, 15);
  assert.ok(stops.slice(2, -2).every(stop => stop.position > 0.5 && stop.position < 0.8));
  assert.ok(oklabChroma(stops[Math.floor(stops.length / 2)]!.color) > 0.1);
});

test('emblem picker tile background preserves field colour or chooses a contrasting neutral', () => {
  assert.equal(emblemTileBackground('#1c2f5e', '#f6f5f0', '#1c2f5e', '#f6f5f0'), '#1c2f5e');
  assert.equal(emblemTileBackground('#f6f5f0', '#ffffff', '#1c2f5e', '#f6f5f0'), '#1c2f5e');
  assert.equal(emblemTileBackground('#1c2f5e', '#1c2f5e', '#1c2f5e', '#f6f5f0'), '#f6f5f0');
});

test('render plans are cached by complete kit, badge, and sponsor settings', () => {
  const first = getKitRenderPlan(DEFAULT_HOME_KIT, DEFAULT_BADGE, 'SPONSOR');
  const sameKit = getKitRenderPlan({ ...DEFAULT_HOME_KIT }, { ...DEFAULT_BADGE }, 'SPONSOR');
  const changedKit = getKitRenderPlan(
    { ...DEFAULT_HOME_KIT, shorts: '#ffffff' },
    DEFAULT_BADGE,
    'SPONSOR',
  );
  const changedBadge = getKitRenderPlan(
    DEFAULT_HOME_KIT,
    { ...DEFAULT_BADGE, symbol: 'lion' },
    'SPONSOR',
  );
  const changedSponsor = getKitRenderPlan(DEFAULT_HOME_KIT, DEFAULT_BADGE, 'ASHBROOK');

  assert.strictEqual(first, sameKit);
  assert.notStrictEqual(first, changedKit);
  assert.notStrictEqual(first, changedBadge);
  assert.notStrictEqual(first, changedSponsor);
});

test('sponsor ink chooses the stronger main-colour contrast with an opposite outline', () => {
  assert.deepEqual(sponsorInkForMain(COLOURS.navy), {
    color: '#ffffff',
    outlineColor: '#1b1b1d',
  });
  assert.deepEqual(sponsorInkForMain(COLOURS.white), {
    color: '#1b1b1d',
    outlineColor: '#ffffff',
  });
  assert.deepEqual(sponsorInkForMain(COLOURS.amber), {
    color: '#1b1b1d',
    outlineColor: '#ffffff',
  });
});

test('native renderer errors use SVG fallback and web keeps the SVG until artwork is ready', () => {
  assert.equal(shouldUseSvgFallback('ios', 'error'), true);
  assert.equal(shouldUseSvgFallback('android', 'error'), true);
  assert.equal(shouldUseSvgFallback('web', 'error'), true);
  assert.equal(shouldUseSvgFallback('web', 'loading'), true);
  assert.equal(shouldUseSvgFallback('web', 'ready', false), true);
  assert.equal(shouldUseSvgFallback('web', 'ready', true), false);
  assert.equal(shouldUseSvgFallback('ios', 'loading'), false);
  assert.equal(shouldUseSvgFallback('android', 'ready'), false);
});
