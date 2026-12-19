import assert from 'node:assert/strict';
import test from 'node:test';
import colors, { compact, UI_SCALE } from '../constants/colors';

test('compact design tokens apply the shared 14 percent size reduction',()=>{
  assert.equal(UI_SCALE,.86);
  assert.equal(compact(16),14);
  assert.equal(colors.space[4],14);
  assert.equal(colors.text.md,12);
  assert.equal(colors.radius,14);
});

test('compact sizing preserves minimum touch target dimensions',()=>{
  assert.equal(compact(50,44),44);
  assert.equal(compact(60,44),52);
});
