import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/game';
import { runStadiumFinanceBenchmark } from '../game/benchmarks';
import { parseSave } from '../game/save';
import { asLegacyThreeDivisionSave } from './legacy-world';
import {
  advanceProgression, buildFacility, buildGround, FACILITIES, loanEligibility,
  accessCapacity, clubCrowdDemand, desiredAttendance, migrateLegacyDevelopment,
  migrateLegacyStage, PROGRESSION, progressionCost, projectedGroundIncome,
  settleGroundLoanRepayments, stadiumCapacity, STADIUM_COSTS,
} from '../game/progression';
import { finalizeSeasonReview, playRound, startNextSeason } from '../game/game';
import { divisionState } from '../game/league';

test('the ground has six chapters, five capacities, and fixed build prices',()=>{
  assert.equal(PROGRESSION.length,6);
  assert.deepEqual(PROGRESSION.map(item=>item.label),[
    'The Rec','The Town Ground','The Grand Ground','The Fortress','The Cathedral',"Women's ground",
  ]);
  assert.deepEqual(PROGRESSION.map(item=>item.capacity),[3000,8000,18000,32000,52000,52000]);
  assert.deepEqual([...STADIUM_COSTS],[0,120000,750000,2500000,7000000,4000000]);
  assert.deepEqual(PROGRESSION.map((_,index)=>progressionCost(index)),[...STADIUM_COSTS]);
  assert.equal(FACILITIES.length,9);
});

test('crowd demand follows division baselines, success, popularity and the one-season ground boost',()=>{
  assert.deepEqual([0,1,2,3].map(division=>desiredAttendance(50,division)),[3000,6000,15000,35000]);
  assert.ok(desiredAttendance(100,3)>desiredAttendance(50,3));
  const game=createGame(72500),club=game.clubs.find(item=>item.id===game.ownClubId)!;
  const normal=clubCrowdDemand(game,club,false);
  game.groundOpeningSeason=game.season;
  assert.equal(clubCrowdDemand(game,club),Math.round(normal*1.2));
  game.groundOpeningSeason=game.season-1;
  assert.equal(clubCrowdDemand(game,club),normal);
});

test('new grounds have no access cap and migrated access floors remain intact',()=>{
  const game=createGame(72500);
  game.progressIndex=1;
  assert.equal(accessCapacity(game),8000);
  game.legacyAccessCapacityFloor=12000;
  assert.equal(accessCapacity(game),12000);
});

test('facilities can be bought in any order without advancing stadium progress',()=>{
  const game=createGame(72501);game.cash=500000;
  for(const facility of [...FACILITIES].reverse())buildFacility(game,facility.id);
  assert.deepEqual(game.facilities,[...FACILITIES].reverse().map(item=>item.id));
  assert.equal(game.progressIndex,0);
  assert.equal(game.academy.level,1);
  assert.equal(game.cash,500000-FACILITIES.reduce((sum,item)=>sum+(item.cost??0),0));
});

test('debt and insufficient cash block facilities and stadium upgrades',()=>{
  const game=createGame(72502);game.cash=-1;
  assert.throws(()=>buildFacility(game,'trainingPitch'),/frozen development spending/);
  assert.throws(()=>advanceProgression(game),/frozen development spending/);
  game.cash=19999;
  assert.throws(()=>buildFacility(game,'trainingPitch'),/Not enough cash/);
  game.cash=20000;
  assert.equal(buildFacility(game,'trainingPitch'),20000);
  assert.throws(()=>buildFacility(game,'trainingPitch'),/already been built/);
});

test('version-3 saves retain stadium progress and every facility already built',()=>{
  const game=createGame(72503),legacy=asLegacyThreeDivisionSave(game,3);
  legacy.aiTransfers=legacy.aiTransfers.filter((item:{reason:string})=>item.reason!=='market');
  legacy.progressIndex=23;
  delete legacy.facilities;
  delete legacy.academy;
  const migrated=parseSave(JSON.stringify(legacy));
  assert.equal(migrated.version,9);
  assert.equal(migrated.progressIndex,4);
  assert.equal(migrated.legacyCapacityFloor,59000);
  assert.ok(migrated.facilities.includes('megastore'));
  assert.ok(migrated.facilities.includes('clubMuseum'));
  assert.equal(migrated.academy.level,1);

  const partial=migrateLegacyDevelopment(10);
  assert.equal(partial.progressIndex,7);
  assert.deepEqual(partial.facilities,['trainingPitch','medical','academy']);
});

test('finance benchmark separates annual cash measures and simulates both career paths',()=>{
  const report=runStadiumFinanceBenchmark([20261241],10);
  assert.equal(report.unmanaged[0]!.seasons.length,10);
  assert.equal(report.autoManager[0]!.seasons.length,10);
  assert.equal(report.divisions.length,4);
  assert.equal(report.autoManager[0]!.unrecoverableDebt,false);
  assert.ok(report.autoManager[0]!.minimumCash>=0);
  assert.deepEqual(report.stageCosts.map(stage=>stage.cost),[0,120000,750000,2500000,7000000,4000000]);
});

test('legacy ground progress maps to the nearest capacity without losing capacity access',()=>{
  assert.deepEqual(migrateLegacyStage(0),{progressIndex:0,legacyCapacity:3000,legacyAccessCapacity:1800});
  assert.deepEqual(migrateLegacyStage(10),{progressIndex:3,legacyCapacity:38000,legacyAccessCapacity:38000});
  assert.deepEqual(migrateLegacyStage(16),{progressIndex:4,legacyCapacity:59000,legacyAccessCapacity:59000});
});

function prepareSummer(seed:number) {
  const game=createGame(seed);
  for(let round=0;round<14;round++)playRound(game,true);
  finalizeSeasonReview(game);
  return game;
}

test('ground construction requires the listed facilities and runs once per summer',()=>{
  const game=prepareSummer(72505);
  game.cash=1_000_000;
  assert.throws(()=>buildGround(game,'full'),/Youth academy, Club shop/);
  buildFacility(game,'academy');buildFacility(game,'clubShop');
  buildGround(game,'full');
  assert.equal(game.progressIndex,1);
  assert.equal(game.groundOpeningSeason,2);
  assert.equal(stadiumCapacity(game),3000);
  assert.throws(()=>buildGround(game,'full'),/Only one ground/);
  startNextSeason(game);
  assert.equal(game.season,2);
  for(let round=0;round<14;round++) {
    const fixture=divisionState(game).schedule[game.round]!.find(item=>
      item.homeId===game.ownClubId||item.awayId===game.ownClubId,
    )!;
    playRound(game,true);
    if(fixture.homeId===game.ownClubId) {
      assert.equal(stadiumCapacity(game),8000);
      return;
    }
    assert.equal(stadiumCapacity(game),3000);
  }
  assert.fail('The next season should include a home fixture.');
});

test('a bank loan uses the projected-ground loss test and repays five annual amounts',()=>{
  const game=prepareSummer(72506);
  game.cash=2_000_000;
  game.lastSeasonReview!.cashChange=500_000;
  game.summaries.at(-1)!.totalIncome=2_000_000;
  buildFacility(game,'academy');buildFacility(game,'clubShop');
  const offer=loanEligibility(game,1);
  assert.equal(offer.approved,true);
  assert.equal(offer.deposit,60_000);
  assert.equal(offer.principal,60_000);
  assert.equal(offer.interest,3_600);
  assert.equal(offer.annualPayment,12_720);
  buildGround(game,'loan');
  assert.equal(game.cash,2_000_000-35_000-25_000-60_000);
  assert.equal(game.groundLoans[0]!.paymentsRemaining,5);
  const secondLoan=loanEligibility(game,2);
  assert.equal(secondLoan.annualRepayments,92_220);
  assert.equal(secondLoan.approved,true);
  game.lastSeasonReview!.cashChange=-Math.ceil(projectedGroundIncome(game,2)*.16);
  assert.equal(loanEligibility(game,2).approved,false);
  game.lastSeasonReview!.cashChange=Math.floor(projectedGroundIncome(game,2)*.15);
  game.division=0;
  game.season=2;
  const before=game.cash;
  assert.equal(settleGroundLoanRepayments(game),12_720);
  assert.equal(game.cash,before-12_720);
  assert.equal(game.groundLoans[0]!.remainingBalance,50_880);
});

test('a loss last season refuses a ground loan',()=>{
  const game=prepareSummer(72507);
  const projection=projectedGroundIncome(game,1);
  game.lastSeasonReview!.cashChange=-Math.ceil(projection*.16);
  const offer=loanEligibility(game,1);
  assert.equal(offer.approved,false);
  assert.match(offer.reason,/more than 15%/);
});
