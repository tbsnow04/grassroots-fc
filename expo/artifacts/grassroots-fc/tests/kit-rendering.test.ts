import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_BADGE,
  DEFAULT_HOME_KIT,
} from '../game/clubCreation';
import { COLLARS, PATTERNS } from '../game/clubIdentity';
import { getKitRenderPlan, KIT_TEMPLATE_SPEC } from '../components/game/kitRenderPlan';
import { shouldUseSvgFallback } from '../components/game/rendererFallback';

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

  for (const collar of COLLARS) {
    const plan = getKitRenderPlan({ ...DEFAULT_HOME_KIT, collar }, DEFAULT_BADGE);
    assert.equal(plan.collarPrefix, KIT_TEMPLATE_SPEC.collarFiles[collar]);
  }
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

test('native kit rendering errors fall back to SVG but web errors stay visible', () => {
  assert.equal(shouldUseSvgFallback('ios', 'error'), true);
  assert.equal(shouldUseSvgFallback('android', 'error'), true);
  assert.equal(shouldUseSvgFallback('web', 'error'), false);
  assert.equal(shouldUseSvgFallback('ios', 'loading'), false);
  assert.equal(shouldUseSvgFallback('android', 'ready'), false);
});
