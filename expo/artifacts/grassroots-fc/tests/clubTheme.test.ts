import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, ownClub } from '../game/game';
import { clubTheme, contrastRatio } from '../components/game/clubTheme';
import colors from '../constants/colors';

function themedClub(colors:[string,string,string]) {
  const club=ownClub(createGame(20261219));
  assert.ok(club.identity);
  const [dark,accent,light]=colors;
  for(const kit of [club.identity.home,club.identity.away]) {
    kit.main=dark;
    kit.second=accent;
    kit.trim=light;
  }
  club.identity.badge.field=dark;
  club.identity.badge.second=accent;
  club.identity.badge.metal=light;
  return club;
}

test('club theme selects the darkest club colour and the contrasting accent',()=>{
  const theme=clubTheme(themedClub(['#1c2f5e','#e8a93a','#ffffff']));
  assert.equal(theme.primary,'#1c2f5e');
  assert.equal(theme.accent,'#e8a93a');
  assert.ok(contrastRatio(theme.onPrimary,theme.primary)>=4.5);
  assert.ok(contrastRatio(theme.onAccent,theme.accent)>=4.5);
  assert.ok(contrastRatio(theme.accent,theme.primary)>=4.5);
});

test('pale and low-contrast club palettes are adjusted to WCAG AA',()=>{
  const palettes:[string,string,string][]=[
    ['#f5f4f0','#f2f1ed','#fffefa'],
    ['#b2b0b5','#aeadb0','#b0afb1'],
    ['#ffecd0','#fff6ef','#f9f2e7'],
  ];
  for(const palette of palettes) {
    const theme=clubTheme(themedClub(palette));
    assert.ok(contrastRatio(theme.onPrimary,theme.primary)>=4.5,`primary ${theme.primary}`);
    assert.ok(contrastRatio(theme.onAccent,theme.accent)>=4.5,`accent ${theme.accent}`);
    assert.ok(contrastRatio(theme.accent,theme.primary)>=4.5,`accent ${theme.accent} against primary ${theme.primary}`);
    assert.ok(contrastRatio(theme.text,theme.background)>=4.5);
    assert.ok(contrastRatio(theme.muted,theme.card)>=4.5);
  }
});

test('missing club identity uses the accessible fallback theme',()=>{
  const theme=clubTheme(null);
  assert.ok(contrastRatio(theme.onPrimary,theme.primary)>=4.5);
  assert.ok(contrastRatio(theme.onAccent,theme.accent)>=4.5);
});

test('position labels use the requested gold, blue, green and red roles accessibly',()=>{
  assert.deepEqual(Object.keys(colors.position),['GK','DEF','MID','FWD']);
  for(const position of Object.keys(colors.position) as (keyof typeof colors.position)[]) {
    assert.ok(contrastRatio(colors.positionForeground[position],colors.position[position])>=4.5);
  }
});
