import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSeasonAwards, createGame, finalizeSeasonReview, ownClub, playRound, startNextSeason } from '../game/game';
import { parseSave } from '../game/save';
import { renewalDemand, submitRenewalOffer } from '../game/contracts';
import { groupSeasonAwards, objectiveResultText, seasonAwardGroupTitle } from '../game/seasonReviewDisplay';
import type { Player, PlayerSeasonStats } from '../game/types';

function statsFor(
  player:Player,clubId:string,clubName:string,appearances:number,goals:number,averageRating:number,
):PlayerSeasonStats {
  return {
    season:1,clubId,clubName,appearances,goals,assists:0,averageRating,
    ratingTotal:averageRating*appearances,yellowCards:0,redCards:0,playerOfMatch:0,cleanSheets:0,
  };
}

test('season awards honor appearance limits and resolve equal ratings consistently',()=>{
  const game=createGame(56101),division=game.division,own=ownClub(game);
  const [playerA,playerB,youngA,youngB,scorerA,scorerB,underLimit,otherDivision]=own.squad;
  assert.ok(playerA&&playerB&&youngA&&youngB&&scorerA&&scorerB&&underLimit&&otherDivision);
  playerA.age=26;playerB.age=27;
  playerA.seasonStats=[statsFor(playerA,own.id,own.name,7,4,8.2)];
  playerB.seasonStats=[statsFor(playerB,own.id,own.name,7,4,8.2)];
  youngA.age=21;youngB.age=20;
  youngA.seasonStats=[statsFor(youngA,own.id,own.name,5,2,8.9)];
  youngB.seasonStats=[statsFor(youngB,own.id,own.name,5,2,8.9)];
  scorerA.age=25;scorerB.age=25;
  scorerA.seasonStats=[statsFor(scorerA,own.id,own.name,6,15,7.5)];
  scorerB.seasonStats=[statsFor(scorerB,own.id,own.name,6,15,7.5)];
  underLimit.age=25;
  underLimit.seasonStats=[statsFor(underLimit,own.id,own.name,6,3,10)];
  const nationalClub=game.clubs.find(club=>club.division===0)!;
  otherDivision.age=25;
  otherDivision.seasonStats=[statsFor(otherDivision,nationalClub.id,nationalClub.name,14,30,10)];

  const awards=calculateSeasonAwards(game,division);
  assert.equal(awards.playerOfSeason?.playerId,playerA.id);
  assert.equal(awards.topScorer?.playerId,scorerA.id);
  assert.equal(awards.youngPlayer?.playerId,youngA.id);
  assert.equal(awards.yourPlayerOfSeason?.playerId,playerA.id,
    'own award uses the best own-club average with at least seven appearances, not a six-appearance 10.0');

  const cleanSweep=groupSeasonAwards({
    playerOfSeason:awards.playerOfSeason,topScorer:awards.playerOfSeason,youngPlayer:awards.playerOfSeason,
  });
  assert.equal(cleanSweep.length,1);
  assert.deepEqual(cleanSweep[0]!.titles,['Player of the Season','Top scorer','Young Player']);
  assert.equal(seasonAwardGroupTitle(cleanSweep[0]!.titles),
    'Clean sweep: Player of the Season, Top scorer, Young Player');
  assert.equal(groupSeasonAwards(awards).length,3,'distinct award winners retain separate cards');
});

test('season review renders position goals in words and keeps count goals numeric',()=>{
  assert.equal(objectiveResultText({
    kind:'position',title:'Win the league title',progress:6,target:1,
  },6),'Finished 6th · needed 1st');
  assert.equal(objectiveResultText({
    kind:'position',title:'Avoid the bottom two',progress:4,target:6,
  },4),'Finished 4th · needed top 6');
  assert.equal(objectiveResultText({
    kind:'clean_sheets',title:'Keep 4 clean sheets',progress:4,target:4,
  }),'Keep 4 clean sheets · 4/4');
});

test('contracts remain available during the saved review and renewal lasts through next season',()=>{
  const game=createGame(56102),own=ownClub(game);
  for(const player of own.squad)player.contract.endSeason=game.season;
  for(let round=0;round<14;round++)playRound(game,true);
  finalizeSeasonReview(game);
  const review=game.lastSeasonReview!;
  const expiringId=review.expiringContracts[0]!.playerId;
  const expiring=own.squad.find(player=>player.id===expiringId)!;
  assert.equal(game.season,1);
  assert.equal(game.round,14);
  assert.equal(game.seasonReviewPending,true);
  assert.equal(expiring.contract.endSeason,1);
  assert.ok(own.squad.some(player=>player.id===expiringId));
  assert.ok(game.preContracts.some(entry=>entry.playerId===expiringId));
  assert.equal(parseSave(JSON.stringify(game)).seasonReviewPending,true);
  const legacyReview=JSON.parse(JSON.stringify(game));
  delete legacyReview.lastSeasonReview.awards.yourPlayerOfSeason;
  assert.equal(parseSave(JSON.stringify(legacyReview)).lastSeasonReview?.awards.yourPlayerOfSeason,null,
    'saved reviews without the own-club award remain loadable');

  game.rng=1;
  const demand=renewalDemand(expiring,game.division);
  const accepted=submitRenewalOffer(game,expiring.id,{...demand,length:2,weeklyWage:Math.round(demand.weeklyWage*1.1)});
  assert.equal(accepted.accepted,true);
  assert.ok(!game.preContracts.some(entry=>entry.playerId===expiringId));
  assert.ok(expiring.contract.endSeason>game.season);
  startNextSeason(game);
  assert.equal(game.season,2);
  assert.equal(game.round,0);
  assert.equal(game.seasonReviewPending,false);
  assert.ok(own.squad.some(player=>player.id===expiringId));
  assert.equal(game.lastSeasonReview!.expiringContracts.find(item=>item.playerId===expiringId)?.status,'renewed');
  const unrenewedId=review.expiringContracts.find(item=>item.playerId!==expiringId)?.playerId;
  assert.ok(unrenewedId);
  assert.ok(!own.squad.some(player=>player.id===unrenewedId));
  playRound(game);
  assert.equal(game.round,1);
  assert.equal(parseSave(JSON.stringify(game)).lastSeasonReview?.season,1);
});
