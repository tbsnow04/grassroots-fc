import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BADGE_BACKGROUNDS, BADGE_EMBLEMS, BADGE_SHAPES, COLLAR_LABELS, COLLARS,
  PATTERNS, SYMBOLS, badgeSvg, isBadgeEmblemSymbol, isSupportedBadgeSymbol, randomIdentity, shirtSvg, shortsSvg, socksSvg,
} from '../game/clubIdentity';
import {
  AI_CLUB_LOCATIONS, CLUB_REGIONS, DEFAULT_BADGE, DEFAULT_HOME_KIT, ENGLISH_TOWNS, STARTING_SQUADS,
  badgeEstText, defaultClubSetup, nicknameSuggestions, rivalryDistance,
} from '../game/clubCreation';
import { createGame } from '../game/game';
import { seededRandom } from '../game/random';
import { parseSave } from '../game/save';
import { runAutoManagerDebug } from '../game/debug';
import { asLegacyThreeDivisionSave } from './legacy-world';
import type { ClubSetup } from '../game/clubCreation';
import type { StartingSquad } from '../game/types';

test('the club creator includes 120 unique English towns and a rival location for every AI club',()=>{
  assert.equal(ENGLISH_TOWNS.length,120);
  assert.equal(new Set(ENGLISH_TOWNS.map(town=>town.name)).size,120);
  assert.equal(AI_CLUB_LOCATIONS.length,31);
  assert.equal(CLUB_REGIONS.length,7);
  assert.deepEqual(nicknameSuggestions('Ashbrook'),['The Castle','The Town','The Brook']);
});

test('every kit pattern and collar produces valid kit artwork',()=>{
  for(const pattern of PATTERNS)for(const collar of COLLARS) {
    const kit={...DEFAULT_HOME_KIT,pattern,collar};
    for(const svg of [shirtSvg(kit),shortsSvg(kit),socksSvg(kit)]) {
      assert.ok(svg.length>100,`${pattern}/${collar} produced empty artwork`);
      assert.doesNotMatch(svg,/undefined|NaN/);
    }
  }
  assert.equal(COLLAR_LABELS.polo,'Collar');
  const poloShirt=shirtSvg({...DEFAULT_HOME_KIT,collar:'polo'});
  assert.doesNotMatch(poloShirt,/<circle\b|<rect x="97" y="29"/);
});

test('new kit patterns are represented in the compact SVG renderer',()=>{
  const addedPatterns=['centre-stripe','checks','diagonal-stripes','thin-hoops','shoulder-yoke','side-panels','gradient-fade'] as const;
  for(const pattern of addedPatterns) {
    const svg=shirtSvg({...DEFAULT_HOME_KIT,pattern});
    assert.match(svg,/fill="#e8a93a"/,`${pattern} is missing the second-colour shapes`);
    assert.doesNotMatch(svg,/undefined|NaN/);
  }
  const matrix=shirtSvg({...DEFAULT_HOME_KIT,pattern:'centre-stripe'})
    .match(/transform="matrix\(([^)]*)\)"/)?.[1].split(/\s+/).map(Number);
  assert.ok(matrix,'new pattern shapes should map from the 1024-space shirt crop');
  const [scaleX,skewY,skewX,scaleY,translateX,translateY]=matrix;
  assert.ok(Math.abs(translateX+scaleX*140)<1e-9);
  assert.ok(Math.abs(translateX+scaleX*884-200)<1e-9);
  assert.ok(Math.abs(translateY+scaleY*70)<1e-9);
  assert.ok(Math.abs(translateY+scaleY*940-170)<1e-9);
  assert.equal(skewX,0);
  assert.equal(skewY,0);
  const fadeSvg=shirtSvg({...DEFAULT_HOME_KIT,pattern:'gradient-fade'});
  assert.match(fadeSvg,/<circle\b/);
  assert.equal(fadeSvg.match(/<linearGradient\b/g)?.length,1,
    'only the shirt fabric shading gradient remains; the colour pattern is halftone');
});

test('every badge shape, background, and symbol combination renders valid artwork',()=>{
  for(const shape of BADGE_SHAPES)for(const background of BADGE_BACKGROUNDS)
    for(const symbol of [...SYMBOLS,...BADGE_EMBLEMS]) {
    const svg=badgeSvg({...DEFAULT_BADGE,shape,background,symbol:symbol.id});
    assert.ok(svg.length>100,`${shape}/${background}/${symbol.id} produced empty artwork`);
    assert.doesNotMatch(svg,/undefined|NaN/);
    assert.doesNotMatch(svg,/<textPath\b/i,`${shape}/${background}/${symbol.id} used textPath`);
  }
});

test('new badge emblems are grouped and legacy game symbols remain accepted',()=>{
  assert.equal(BADGE_EMBLEMS.length,69);
  assert.deepEqual(new Set(BADGE_EMBLEMS.map(emblem=>emblem.category)),new Set(['animals','places','symbols']));
  const expectedPlaces=[
    'castle','tower','city-gate','spire','cathedral','clock-tower','bridge','viaduct','lighthouse',
    'windmill','waterwheel','mill','pithead','locomotive','tall-ship','longship','anchor','crane',
    'hammer-anvil','pickaxes','oak-tree','pines','mountains','waves',
  ];
  assert.deepEqual(BADGE_EMBLEMS.filter(emblem=>emblem.category==='places').map(emblem=>emblem.name),expectedPlaces);
  assert.ok(BADGE_EMBLEMS.every(emblem=>emblem.label.length<=10),
    'picker labels should fit without clipping');
  assert.equal(BADGE_EMBLEMS.find(emblem=>emblem.name==='lion-rampant')?.label,'Lion');
  assert.equal(BADGE_EMBLEMS.find(emblem=>emblem.name==='hammer-anvil')?.label,'Hammer');
  assert.equal(BADGE_EMBLEMS.find(emblem=>emblem.name==='compass-star')?.label,'Compass');
  assert.equal(isSupportedBadgeSymbol('emblem-lion-rampant'),true);
  assert.equal(isSupportedBadgeSymbol('castle'),true);
  assert.equal(isSupportedBadgeSymbol('unknown-symbol'),false);
  const setup=defaultClubSetup();
  setup.identity.badge.symbol='emblem-lion-rampant';
  const game=createGame(8812,setup);
  assert.equal(parseSave(JSON.stringify(game)).clubs
    .find(club=>club.id===game.ownClubId)?.identity?.badge.symbol,'emblem-lion-rampant');
});

test('new kits match lower colours to the shirt until those colours are edited',()=>{
  for(const kit of [DEFAULT_HOME_KIT,defaultClubSetup().identity.away]) {
    assert.equal(kit.shorts,kit.main);
    assert.equal(kit.socks,kit.main);
    assert.equal(kit.sockBand,kit.second);
    assert.equal(kit.shortsFollowShirt,true);
    assert.equal(kit.socksFollowShirt,true);
  }
});

test('seeded club identities are repeatable',()=>{
  const identity=randomIdentity(seededRandom(8812),'Ashbrook Town','EST. 2026');
  assert.deepEqual(identity,
    randomIdentity(seededRandom(8812),'Ashbrook Town','EST. 2026'));
  assert.ok(isBadgeEmblemSymbol(identity.badge.symbol));
  const roundel=badgeSvg({...DEFAULT_BADGE,shape:'roundel',est:badgeEstText('roundel')});
  assert.doesNotMatch(roundel,/<textPath\b/i);
  assert.match(roundel,/font-family="Cinzel"/);
  assert.doesNotMatch(roundel,/font-family="[^"]*,|font-weight=/);
  const roundelLetters=[...roundel.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(match=>match[1]).join('');
  assert.ok(roundelLetters.endsWith('EST.2026'));
  assert.doesNotMatch(roundel,/EST\. EST\./);
});

test('25-character club names shrink ribbon lettering compared with Ely City',()=>{
  const letteringSize=(name:string)=>{
    const svg=badgeSvg({...DEFAULT_BADGE,shape:'crest',name});
    const letter=svg.match(/<text\b(?=[^>]*transform="rotate\()[^>]*font-size="([\d.]+)"[^>]*>[^<]+<\/text>/);
    assert.ok(letter,`no curved name lettering found for ${name}`);
    return Number(letter[1]);
  };
  const shortNameSize=letteringSize('Ely City');
  const longNameSize=letteringSize('A'.repeat(25));
  assert.ok(longNameSize<shortNameSize,`${longNameSize} should be smaller than ${shortNameSize}`);
});

test('default and founded rival distances use the selected town and club',()=>{
  const setup=defaultClubSetup();
  const expected=rivalryDistance(setup.town,setup.rivalId);
  assert.equal(setup.rivalDistanceMiles,expected);
  assert.notEqual(expected,14);
  const game=createGame(20261202,setup);
  const club=game.clubs.find(item=>item.id===game.ownClubId)!;
  assert.equal(club.rivalDistanceMiles,rivalryDistance(club.town!,club.rivalId!));
});

const setupFor=(startingSquad:StartingSquad):ClubSetup=>({
  ...defaultClubSetup(startingSquad),
});

test('all three starting squads contain 18 players, two keepers, and no wonderkids',()=>{
  for(const startingSquad of STARTING_SQUADS) {
    const game=createGame(20261202,setupFor(startingSquad));
    const club=game.clubs.find(item=>item.id===game.ownClubId)!;
    assert.equal(game.division,1);
    assert.equal(club.division,1);
    assert.equal(club.squad.length,18);
    assert.equal(club.squad.filter(player=>player.position==='GK').length,2);
    assert.ok(club.squad.every(player=>!player.wonderkidGem&&!player.wonderkidDiscovered));
    assert.equal(game.cash,80_000);
  }
});

test('legacy version-five careers receive identity and location without changing their club or RNG',()=>{
  const old=asLegacyThreeDivisionSave(createGame(332211),5) as any;
  const clubName=old.clubs.find((club:any)=>club.id===old.ownClubId).name;
  delete old.derbyHistory;
  for(const club of old.clubs) {
    delete club.identity;delete club.town;delete club.region;delete club.nickname;
    delete club.managerName;delete club.groundStyle;delete club.rivalId;
    delete club.rivalDistanceMiles;delete club.derbyName;
  }
  const oldRng=old.rng;
  const migrated=parseSave(JSON.stringify(old));
  assert.equal(migrated.version,9);
  assert.equal(migrated.clubs.length,32);
  assert.equal(migrated.rng,oldRng);
  assert.equal(migrated.clubs.find(club=>club.id===migrated.ownClubId)?.name,clubName);
  assert.ok(migrated.clubs.every(club=>club.identity&&club.town&&club.region));
  assert.equal(migrated.clubs.find(club=>club.id===migrated.ownClubId)?.rivalId,null);
  assert.deepEqual(parseSave(JSON.stringify(old)).clubs.map(club=>club.identity),
    migrated.clubs.map(club=>club.identity));
});

test('starting squad presets keep wages near their requested baselines',()=>{
  const baseline=createGame(662211,setupFor('Balanced'));
  const baselineClub=baseline.clubs[0]!;
  const baseWages=baselineClub.squad.reduce((sum,player)=>sum+player.contract.weeklyWage,0);
  const measures:Record<StartingSquad,{age:number;wages:number}>={} as Record<StartingSquad,{age:number;wages:number}>;
  for(const startingSquad of STARTING_SQUADS) {
    const game=createGame(662211,setupFor(startingSquad));
    const club=game.clubs[0]!;
    measures[startingSquad]={
      age:club.squad.reduce((sum,player)=>sum+player.age,0)/club.squad.length,
      wages:club.squad.reduce((sum,player)=>sum+player.contract.weeklyWage,0),
    };
  }
  assert.ok(measures['Young and hungry']!.age>=20&&measures['Young and hungry']!.age<=23);
  assert.ok(measures.Balanced!.age>=24&&measures.Balanced!.age<=27);
  assert.ok(measures.Experienced!.age>=27&&measures.Experienced!.age<=31);
  assert.ok(Math.abs(measures['Young and hungry']!.wages/baseWages-.85)<.03);
  assert.ok(Math.abs(measures.Experienced!.wages/baseWages-1.15)<.03);
});

test('10-season auto-manager careers keep each starting squad solvent and at sane ages',()=>{
  for(const [index,startingSquad] of STARTING_SQUADS.entries()) {
    const report=runAutoManagerDebug(10,20261202+index,defaultClubSetup(startingSquad));
    assert.equal(report.rows.length,10);
    assert.ok(report.rows.every(row=>row.cash>=0),`${startingSquad} ended a season below £0`);
    assert.ok(report.rows.every(row=>row.averageAge>=18&&row.averageAge<=35),
      `${startingSquad} age range left 18–35`);
  }
});
