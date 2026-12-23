import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFacility, createGame, ownClub, playRound, rolloverSeason, finalizeSeasonReview } from '../game/game';
import { divisionState, sortedTable } from '../game/league';
import { defaultClubSetup, NATIONAL_LEAGUE_CLUBS } from '../game/clubCreation';
import { BADGE_EMBLEMS, isBadgeEmblemSymbol } from '../game/clubIdentity';
import { colorContrast } from '../game/colorMath';
import { createLoanOffers, generateAcademyIntake, signAcademyCandidate } from '../game/academy';
import { divisionWageMultiplier, weeklyWageForOverall } from '../game/contracts';
import { parseSave } from '../game/save';
import { runDebug, runMismatch } from '../game/debug';
import type { LegacyGameState } from '../game/types';
import { asLegacyThreeDivisionSave } from './legacy-world';

test('world contains four eight-club divisions with unique persistent squads',()=>{
  const game=createGame();
  assert.equal(game.clubs.length,32);
  assert.equal(game.leagues.length,4);
  assert.equal(new Set(game.clubs.map(c=>c.id)).size,32);
  const players=game.clubs.flatMap(c=>c.squad);
  assert.equal(players.length,576);assert.equal(new Set(players.map(p=>p.id)).size,576);
  const nationalLeague=game.clubs.filter(club=>club.division===0);
  assert.deepEqual(nationalLeague.map(club=>club.name),NATIONAL_LEAGUE_CLUBS.map(club=>club.name));
  assert.ok(nationalLeague.every(club=>club.region&&club.identity&&club.town));
  const averages=[0,1,2,3].map(division=>{
    const squad=game.clubs.filter(club=>club.division===division).flatMap(club=>club.squad);
    return squad.reduce((sum,player)=>sum+player.overall,0)/squad.length;
  });
  assert.ok(averages.every((average,index)=>index===0||averages[index-1]!<average),
    `Initial division averages ${averages.join(' < ')}`);
  for(const l of game.leagues) {
    assert.equal(l.table.length,8);assert.equal(l.schedule.flat().length,56);
    const fixtures=l.schedule.flat();
    for(const club of game.clubs.filter(item=>item.division===l.division)) {
      const clubFixtures=fixtures.filter(fixture=>fixture.homeId===club.id||fixture.awayId===club.id);
      assert.equal(clubFixtures.length,14);
      for(const opponent of game.clubs.filter(item=>item.division===l.division&&item.id!==club.id)) {
        const matchup=clubFixtures.filter(fixture=>fixture.homeId===opponent.id||fixture.awayId===opponent.id);
        assert.equal(matchup.length,2);
        assert.equal(matchup.filter(fixture=>fixture.homeId===club.id).length,1);
      }
    }
    assert.ok(l.table.every(t=>game.clubs.find(c=>c.id===t.clubId)!.division===l.division));
  }
  playRound(game);
  assert.ok(game.leagues.every(l=>l.totals.games===4));
});
test('every AI club has a bundled visible emblem and own badge migration is untouched',()=>{
  const first=createGame(881_203),second=createGame(881_203);
  const aiClubs=first.clubs.filter(club=>club.id!==first.ownClubId);
  const secondClubs=new Map(second.clubs.map(club=>[club.id,club]));
  const testDir=dirname(fileURLToPath(import.meta.url));
  const emblemSource=readFileSync(join(testDir,'../components/game/emblemAssets.ts'),'utf8');
  assert.equal(aiClubs.length,31);
  for(const club of aiClubs) {
    const badge=club.identity!.badge,emblemName=badge.symbol.slice('emblem-'.length);
    assert.ok(isBadgeEmblemSymbol(badge.symbol),`${club.name} must use one of the 69 supplied emblems`);
    assert.ok(existsSync(join(testDir,`../assets/badge-emblems/${emblemName}.png`)),
      `${club.name} emblem ${emblemName} must have an image asset`);
    assert.match(emblemSource,new RegExp(`(?:'${emblemName}'|${emblemName}):\\s*require\\(`),
      `${club.name} emblem ${emblemName} must be registered for rendering`);
    assert.ok(colorContrast(badge.field,badge.metal)>=3,
      `${club.name} emblem should contrast with its badge field`);
    assert.equal(badge.symbol,secondClubs.get(club.id)!.identity!.badge.symbol,
      `${club.name} emblem selection should be deterministic`);
  }

  const setup=defaultClubSetup();
  setup.identity.badge.symbol='emblem-waves';
  setup.identity.badge.field='#1c2f5e';
  setup.identity.badge.metal='#e8a93a';
  const saved=createGame(881_203,setup);
  const ownBadge=JSON.parse(JSON.stringify(ownClub(saved).identity!.badge));
  const damagedAi=saved.clubs.find(club=>club.id!==saved.ownClubId)!;
  damagedAi.identity!.badge.symbol='castle';
  damagedAi.identity!.badge.metal=damagedAi.identity!.badge.field;
  const loaded=parseSave(JSON.stringify(saved));
  assert.deepEqual(ownClub(loaded).identity!.badge,ownBadge);
  const repaired=loaded.clubs.find(club=>club.id===damagedAi.id)!.identity!.badge;
  assert.ok(isBadgeEmblemSymbol(repaired.symbol));
  assert.ok(colorContrast(repaired.field,repaired.metal)>=3);
});
test('promotion and relegation swap actual clubs at both boundaries without cascading',()=>{
  const game=createGame(),before=new Map(game.clubs.map(c=>[c.id,c.division]));
  game.round=14;
  for(const l of game.leagues) l.table.forEach((t,i)=>{
    Object.assign(t,{p:14,w:7,d:0,l:7,pts:21,gf:24-i,ga:10});
  });
  const ranks=game.leagues.map(l=>sortedTable(l.table));
  const expected=new Map(before);
  for(let lower=0;lower<game.leagues.length-1;lower++) {
    ranks[lower]!.slice(0,2).forEach(t=>expected.set(t.clubId,lower+1));
    ranks[lower+1]!.slice(-2).forEach(t=>expected.set(t.clubId,lower));
  }
  rolloverSeason(game);
  for(const c of game.clubs) assert.equal(c.division,expected.get(c.id),c.name);
  assert.equal(game.clubs.filter(c=>before.get(c.id)!==c.division).length,12);
  assert.ok(game.clubs.every(c=>Math.abs(c.division-before.get(c.id)!)<=1));
  assert.ok(game.leagues.every(l=>l.table.length===8));
  assert.equal(ownClub(game).division,game.division);
});
test('relegation rescales every retained contract to the lower division schedule',()=>{
  const game=createGame(2027),own=ownClub(game);
  const relegatedAi=game.clubs.find(club=>club.division===1&&club.id!==own.id)!;
  for(const club of [own,relegatedAi])for(const player of club.squad) {
    player.age=25;
    player.contract.endSeason=game.season+3;
  }
  const expectedWages=new Map([own,relegatedAi].flatMap(club=>club.squad.map(player=>[
    player.id,Math.round(player.contract.weeklyWage*divisionWageMultiplier(0)/divisionWageMultiplier(1)),
  ] as const)));
  game.cash=1_000_000;game.round=14;
  for(const league of game.leagues) {
    const clubs=game.clubs.filter(club=>club.division===league.division).sort((a,b)=>a.id.localeCompare(b.id));
    const ranked=league.division===1
      ?[...clubs.filter(club=>club.id!==own.id&&club.id!==relegatedAi.id),relegatedAi,own]
      :clubs;
    league.table.forEach(row=>{
      const position=ranked.findIndex(club=>club.id===row.clubId);
      Object.assign(row,{p:14,w:14,d:0,l:0,pts:8-position,gf:20-position,ga:8});
    });
  }
  rolloverSeason(game);
  assert.equal(own.division,0);
  assert.equal(relegatedAi.division,0);
  let checked=0;
  for(const [playerId,expectedWage] of expectedWages) {
    const player=game.clubs.flatMap(club=>club.squad).find(item=>item.id===playerId);
    if(player) {
      checked++;
      assert.equal(player.contract.weeklyWage,expectedWage,player.name);
    }
  }
  assert.ok(checked>=expectedWages.size-3,`${checked} of ${expectedWages.size} players remained after normal AI recruitment`);
});
test('promotion rescales existing contracts to the new division schedule',()=>{
  const game=createGame(2028),own=ownClub(game),before=new Map(own.squad.map(player=>[
    player.id,Math.round(player.contract.weeklyWage*divisionWageMultiplier(2)/divisionWageMultiplier(1)),
  ]));
  for(const player of own.squad) {
    player.age=25;
    player.contract.endSeason=game.season+3;
  }
  game.cash=1_000_000;game.round=14;
  game.progressIndex=3;
  for(const league of game.leagues) {
    const clubs=game.clubs.filter(club=>club.division===league.division).sort((a,b)=>a.id.localeCompare(b.id));
    const ranked=league.division===1?[own,...clubs.filter(club=>club.id!==own.id)]:clubs;
    league.table.forEach(row=>{
      const position=ranked.findIndex(club=>club.id===row.clubId);
      Object.assign(row,{p:14,w:14,d:0,l:0,pts:8-position,gf:20-position,ga:8});
    });
  }
  rolloverSeason(game);
  assert.equal(own.division,2);
  for(const [playerId,expectedWage] of before) {
    const player=own.squad.find(item=>item.id===playerId);
    assert.ok(player,`promoted player ${playerId} remains at the club`);
    assert.equal(player.contract.weeklyWage,expectedWage,player.name);
  }
});
test('season income and wage totals reconcile with cash and division match counts',()=>{
  const report=runDebug(3);
  let cash=80000;
  for(const row of report.rows) {
    assert.equal(row.totalIncome-row.totalWages-row.totalOperatingCosts,row.operatingNet);
    const objectiveCash=(row.objectiveReview?.mainCashReward??0)+(row.objectiveReview?.sideCashReward??0);
    cash+=row.operatingNet+row.prizeMoney+row.promotionBonus+row.forcedSaleAmount+objectiveCash;assert.equal(row.cash,cash);
    assert.deepEqual(row.divisionStats.map(d=>d.games),[56,56,56,56]);assert.equal(row.games,224);
    assert.equal(row.aiClubs.length,31);assert.equal(row.topAiClubs.length,3);
    assert.ok(row.topAiClubs.every(c=>c.division===row.division&&c.clubId!=='club-0'));
  }
});
test('all 31 AI club identities persist across a ten-season career',()=>{
  const game=createGame(),original=game.clubs.filter(c=>c.id!==game.ownClubId).map(c=>[c.id,c.name]);
  for(let n=0;n<140;n++) playRound(game);
  assert.deepEqual(game.clubs.filter(c=>c.id!==game.ownClubId).map(c=>[c.id,c.name]),original);
  for(const row of game.summaries) assert.deepEqual(row.aiClubs.map(c=>[c.clubId,c.name]),original);
  assert.ok(game.summaries[9]!.aiClubs.some(c=>c.overall!==game.summaries[0]!.aiClubs.find(p=>p.clubId===c.clubId)!.overall));
});
test('midseason v2 save migration preserves career data and catches up only added divisions',()=>{
  const fresh=createGame();for(let n=0;n<4;n++) playRound(fresh);
  const {leagues,freeAgents,shortlist,...rest}=fresh;
  const active=divisionState(fresh);
  const legacy:LegacyGameState={
    ...rest,version:2,
    clubs:fresh.clubs.filter(c=>c.division===fresh.division).map(({division,style,squad,identity,town,region,
      nickname,managerName,groundStyle,groundName,rivalId,rivalDistanceMiles,derbyName,...club})=>({
      ...club,squad:squad.map(({contract,seasonStats,...player})=>player),
      tempo:style==='Possession'?'Balanced':style==='Counter-attack'?'Attacking':'Defensive',
    })),
    market:fresh.market.map(({player,...listing})=>({
      ...listing,player:(({contract,seasonStats,...legacyPlayer})=>legacyPlayer)(player),
    })),
    table:active.table,schedule:active.schedule,
    totals:{...active.totals,operatingNet:fresh.totals.operatingNet},
    summaries:[],
  };
  const raw=JSON.stringify(legacy),upgraded=parseSave(raw);
  assert.equal(upgraded.version,9);assert.equal(upgraded.clubs.length,32);
  assert.equal(upgraded.cash,legacy.cash);assert.equal(upgraded.round,4);assert.equal(upgraded.rng,legacy.rng);
  assert.deepEqual(upgraded.clubs.slice(0,8).map(({division,style,squad,identity,town,region,
    nickname,managerName,groundStyle,groundName,rivalId,rivalDistanceMiles,derbyName,...c})=>({
    ...c,squad:squad.map(({contract,seasonStats,...player})=>player),
    tempo:style==='Possession'?'Balanced':style==='Counter-attack'?'Attacking':'Defensive',
  })),legacy.clubs);
  assert.ok(upgraded.clubs.slice(0,8).every(club=>club.identity&&club.town&&club.region));
  assert.deepEqual(divisionState(upgraded).table,legacy.table);
  assert.equal(upgraded.totals.games,64);assert.ok(upgraded.leagues.every(l=>l.totals.games===16));
  assert.ok(upgraded.clubs.every(club=>club.squad.every(player=>
    Math.abs(player.contract.weeklyWage-weeklyWageForOverall(player.overall,club.division))<=2,
  )));
  const copy=parseSave(JSON.stringify(upgraded));playRound(upgraded);playRound(copy);
  assert.deepEqual(upgraded,copy);assert.equal(JSON.stringify(legacy),raw);
});
test('v6 saves keep all existing clubs in their division and add seeded National League clubs',()=>{
  const original=createGame(58101);
  buildFacility(original,'academy');
  generateAcademyIntake(original);
  const youth=signAcademyCandidate(original,original.academy.candidates[0]!.id);
  youth.age=17;
  createLoanOffers(original,youth.id,'academy');
  const legacy=asLegacyThreeDivisionSave(original,6);
  legacy.academy.offers[0].offers=legacy.academy.offers[0].offers.slice(0,2);
  const oldDivisions=new Map((legacy.clubs as {id:string;division:number}[])
    .map(club=>[club.id,club.division]));
  const upgraded=parseSave(JSON.stringify(legacy));
  assert.equal(upgraded.version,9);
  assert.equal(upgraded.clubs.length,32);
  for(const [id,oldDivision] of oldDivisions) {
    assert.equal(upgraded.clubs.find(club=>club.id===id)?.division,oldDivision+1);
  }
  assert.equal(upgraded.clubs.filter(club=>club.division===0).length,8);
  assert.ok(upgraded.clubs.every(club=>club.identity&&club.town&&club.region));
  assert.equal(upgraded.division,oldDivisions.get(upgraded.ownClubId)!+1);
  const migratedOffers=upgraded.academy.offers.find(offer=>offer.playerId===youth.id)!.offers;
  assert.equal(migratedOffers.length,3);
  assert.equal(new Set(migratedOffers.map(offer=>offer.clubId)).size,3);
  assert.ok(migratedOffers.every(offer=>upgraded.clubs.some(club=>club.id===offer.clubId)));
});
test('save validator rejects duplicate divisions and inconsistent fixtures or finance totals',()=>{
  const good=createGame();
  const invalid=JSON.parse(JSON.stringify(good));invalid.leagues[1].division=0;
  assert.throws(()=>parseSave(JSON.stringify(invalid)));
  const fixtures=JSON.parse(JSON.stringify(good));fixtures.leagues[0].schedule[0][0].homeId='club-23';
  assert.throws(()=>parseSave(JSON.stringify(fixtures)));
  const finance=JSON.parse(JSON.stringify(good));finance.totals.totalIncome=1;
  assert.throws(()=>parseSave(JSON.stringify(finance)));
});
test('5,000-game mismatch uses a 15-point gap and balanced venues',()=>{
  const r=runMismatch();
  assert.equal(r.difference,15);assert.equal(r.strongHomeGames,2500);assert.equal(r.strongAwayGames,2500);
  assert.equal(r.wins+r.draws+r.losses,5000);assert.ok(r.wins>r.losses);
  assert.ok(r.goalsPerMatch>2&&r.goalsPerMatch<4);
});
