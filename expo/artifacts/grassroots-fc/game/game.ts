import type {
  Club, GameState, HalfTimeChoices, LegacyGameState, LegacyPlayer, MatchResult, PlayerSeasonStats,
  PreMatchChoices, Random, SeasonAward, SeasonReview, SeasonTotals,
} from './types';
import { gameRandom, seededRandom, clamp, choose, integer } from './random';
import { agePlayer, averageAge, potentialRangeWidth } from './players';
import { autoLineup, available, FORMATIONS } from './lineup';
import { applyTableResult, countMatch, createSchedule, divisionState, emptyMatchTotals, sortedTable, prizeMoney, promotionBonus } from './league';
import { applyHalftimeSubstitutions, simulateFirstHalf, simulateMatch, simulateSecondHalf } from './sim';
import { applyFinances, projectedClubSeasonEconomics, STARTING_CASH } from './finances';
import {
  buildFacility as buildProgressionFacility, clubCrowdDemand, hasFacility, migrateLegacyDevelopment,
  openGroundAtHomeMatch, playerLodgeRatingBoost, settleGroundLoanRepayments,
  stadiumCapacity, stadiumTier, stadiumHomeBonus,
} from './progression';
import { refreshMarket, tickOffers, transferPlayerToAi } from './transfers';
import { CLUB_NAMES, assignInitialClubIdentities, assignClubIdentity, clubSnapshot, DEFAULT_AI_TARGETS, fillClubFromFreeAgents, freshLeagues, generateClub, recruitAiClub } from './world';
import { AI_CLUB_LOCATIONS, NATIONAL_LEAGUE_CLUBS } from './clubCreation';
import type { ClubSetup } from './clubCreation';
import { playerValueForDivision } from './players';
import { assignSeasonObjectives, settleSeasonObjectives, updateSeasonObjectiveAfterRound } from './objectives';
import { MAX_MATCH_SUBSTITUTIONS } from './constants';
import {
  createPlayerContract, legacyWeeklyWageForOverall, MAX_CLUB_WAGE_SHARE, refreshSquadRoles, renewalDemand,
  scalePlayerWageForDivisionChange,
} from './contracts';
import {
  advanceTransferMarket, resolvePreContractsAtRollover, transferWindow,
} from './transferMarket';
import { recordPlayerSeasonStats } from './playerStats';
import {
  academyCapacity, academyWages, assertAcademyAgeLimitResolved, createAcademyState, generateAcademyIntake,
  recordLoanRound, releaseUndecidedAcademyCandidates, rolloverAcademy,
} from './academy';

export const emptyTotals=():SeasonTotals=>({...emptyMatchTotals(),operatingNet:0,totalIncome:0,totalWages:0,totalOperatingCosts:0});
export const ownClub=(game:GameState) => game.clubs.find(c=>c.id===game.ownClubId)!;
export function buildFacility(game:GameState,id:string):number {
  const cost=buildProgressionFacility(game,id);
  if(id==='academy')generateAcademyIntake(game,gameRandom(game));
  return cost;
}
export function createGame(seed=20261202,setup?:ClubSetup):GameState {
  const game:GameState={
  version:9,rng:seed>>>0||1,nextId:1,ownClubId:'club-0',clubs:[],season:1,round:0,division:1,cash:STARTING_CASH,
    progressIndex:0,facilities:[],shopLevel:0,groundBuildSeason:null,groundOpeningSeason:null,groundOpened:true,
    groundLoans:[],leagues:[],market:[],listings:[],freeAgents:[],shortlist:[],
    transferBids:[],incomingBids:[],preContracts:[],
    ledger:[],lastMatch:null,lastRound:[],summaries:[],totals:emptyTotals(),derbyHistory:[],
    debtWarning:false,academy:createAcademyState(),seasonStartingCash:STARTING_CASH,
    lastSeasonReview:null,seasonReviewPending:false,
    objectives:{
      season:1,
      main:{id:'initial',kind:'position',title:'',target:8,progress:8,completed:true},
      side:{id:'initial',kind:'clean_sheets',title:'',target:1,progress:0,completed:false},
    },
  };
  const rng=gameRandom(game);
  game.clubs=CLUB_NAMES.map((_,i)=>generateClub(game,rng,i,i<24?Math.floor(i/8)+1:0));
  for(let index=0;index<NATIONAL_LEAGUE_CLUBS.length;index++) {
    game.clubs[index+24]!.id=NATIONAL_LEAGUE_CLUBS[index]!.id;
  }
  assignInitialClubIdentities(game.clubs,game.ownClubId,seed>>>0||1,setup);
  game.aiQualityTargets=DEFAULT_AI_TARGETS.map((_,d)=>{
    const players=game.clubs.filter(c=>c.division===d&&c.id!==game.ownClubId).flatMap(c=>c.squad);
    return players.reduce((s,p)=>s+p.overall,0)/players.length;
  });
  game.aiTransfers=[];
  game.leagues=freshLeagues(game.clubs);
  refreshMarket(game,rng);
  advanceTransferMarket(game,rng);
  game.objectives=assignSeasonObjectives(game);
  return game;
}
function applyPlayerAfterMatch(game:GameState,club:Club,result:MatchResult,rng:Random,trackSeasonStats=true):void {
  const stats=club.id===result.homeId?result.homePlayers:result.awayPlayers;
  if(club.id===game.ownClubId&&hasFacility(game,'playerLodge'))for(const stat of stats) {
    const player=club.squad.find(item=>item.id===stat.playerId);
    if(player)stat.rating=Math.min(10,Math.round((stat.rating+playerLodgeRatingBoost(game,player))*10)/10);
  }
  if(trackSeasonStats)recordPlayerSeasonStats(game,club,result);
  const newlyInjured=new Set(result.events.filter(event=>event.type==='injury'&&event.clubId===club.id&&event.minute<90).map(event=>event.playerId));
  const medical=club.id===game.ownClubId&&hasFacility(game,'medical');
  for(const p of club.squad) {
    p.ban=Math.max(0,p.ban-1);
    p.injury=newlyInjured.has(p.id)?Math.max(p.injury,integer(rng,1,medical?1:4)):Math.max(0,p.injury-1);
    if(newlyInjured.has(p.id)) {
      const event=result.events.find(item=>item.type==='injury'&&item.clubId===club.id&&item.playerId===p.id);
      if(event)event.text=`${p.name} injured: out for ${p.injury} matches.`;
    }
    const s=stats.find(s=>s.playerId===p.id);
    if(!s) continue;
    p.history=[...p.history,s.rating].slice(-5);
    if(s.red) p.ban=1;
    const lateRisk=club.id===result.homeId?(result.homeLateInjuryRisk??0):(result.awayLateInjuryRisk??0);
    if(!newlyInjured.has(p.id)&&rng()<(.035+lateRisk)*(medical?.34:1)) {
      p.injury=integer(rng,1,medical?1:4);
        result.events.push({minute:90,type:'injury',clubId:club.id,playerId:p.id,playerName:p.name,
          text:`${p.name} injured: out for ${p.injury} matches.`});
    }
  }
  const scored=club.id===result.homeId?result.homeGoals:result.awayGoals;
  const conceded=club.id===result.homeId?result.awayGoals:result.homeGoals;
  const offices=club.id===game.ownClubId&&hasFacility(game,'clubOffices');
  club.fanInterest=clamp(club.fanInterest+(scored>conceded?2:scored<conceded?-2:0)+(50-club.fanInterest)*.08+(offices?.3:0),0,100);
  // Keep a valid selection where possible; unavailable slots are replaced, never fielded.
  const replacement=autoLineup(club),used=new Set<number>();
  club.lineup=club.lineup.length===11?club.lineup:replacement;
  club.lineup=club.lineup.map((id,i)=>{
    const p=club.squad.find(p=>p.id===id);
    if(p&&p.ban===0&&p.injury===0&&!used.has(p.id)) {used.add(p.id);return id;}
    const candidate=replacement[i];
    if(candidate!=null&&!used.has(candidate)) {used.add(candidate);return candidate;}
    return null;
  });
}
function restorePreMatchChoices(game:GameState,choices:PreMatchChoices):void {
  const club=game.clubs.find(candidate=>candidate.id===choices.clubId);
  if(!club)return;
  club.formation=choices.formation;
  club.style=choices.style;
  const used=new Set<number>();
  club.lineup=FORMATIONS[club.formation].map((position,index)=>{
    const selectedId=choices.lineup[index];
    const selected=selectedId===null||selectedId===undefined
      ?undefined
      :club.squad.find(player=>player.id===selectedId);
    if(selected&&available(selected)&&selected.position===position&&!used.has(selected.id)) {
      used.add(selected.id);
      return selected.id;
    }
    const replacement=club.squad.filter(player=>available(player)&&player.position===position&&!used.has(player.id))
      .sort((a,b)=>b.overall-a.overall||a.id-b.id)[0];
    if(replacement)used.add(replacement.id);
    return replacement?.id??null;
  });
}
export function beginRoundToHalfTime(game:GameState):void {
  if(game.seasonReviewPending)throw new Error('Start the next season before playing another round.');
  if(game.pendingRound)throw new Error('A match is already waiting for its half-time decision.');
  if(game.round===0) {
    assertAcademyAgeLimitResolved(game);
    releaseUndecidedAcademyCandidates(game);
  }
  const rng=gameRandom(game),before:MatchResult[]=[];
  for(const league of game.leagues)for(const fixture of league.schedule[game.round]!) {
    const home=game.clubs.find(club=>club.id===fixture.homeId)!,away=game.clubs.find(club=>club.id===fixture.awayId)!;
    if(home.id===game.ownClubId||away.id===game.ownClubId) {
      let bonus=0;
      if(home.id===game.ownClubId) {
        openGroundAtHomeMatch(game,home.id);
        const fill=Math.min(1,clubCrowdDemand(game,home)/stadiumCapacity(game));
        bonus=stadiumHomeBonus(fill,stadiumTier(game));
      }
      const match=simulateFirstHalf(home,away,rng,bonus);
      const own=ownClub(game);
      const originalChoices:PreMatchChoices={
        clubId:game.ownClubId,formation:own.formation,style:own.style,lineup:[...own.lineup],
      };
      game.pendingRound={stage:'firstHalfPlayback',before,match,originalChoices};
      return;
    }
    const result=simulateMatch(home,away,rng);
    applyPlayerAfterMatch(game,home,result,rng);
    applyPlayerAfterMatch(game,away,result,rng);
    before.push(result);
  }
  throw new Error('No player-club fixture was found in this round.');
}
export function markHalfTimeReached(game:GameState):void {
  if(game.pendingRound)game.pendingRound.stage='halftime';
}
function fixturesForRound(game:GameState):{league:GameState['leagues'][number];fixture:GameState['leagues'][number]['schedule'][number][number]}[] {
  return game.leagues.flatMap(league=>league.schedule[game.round]!.map(fixture=>({league,fixture})));
}
export function finishHalfTimeRound(game:GameState,choices:HalfTimeChoices={},pauseForReview=false):void {
  const pending=game.pendingRound;
  if(!pending)throw new Error('There is no match waiting at half-time.');
  if(pending.stage!=='halftime')throw new Error('The first half must finish before the second half begins.');
  const rng=gameRandom(game),own=ownClub(game);
  if(choices.formation)own.formation=choices.formation;
  if(choices.style)own.style=choices.style;
  const substitutions=choices.substitutions??[];
  if(substitutions.length>MAX_MATCH_SUBSTITUTIONS)throw new Error(`A team may make at most ${MAX_MATCH_SUBSTITUTIONS} substitutions.`);
  applyHalftimeSubstitutions(own,pending.match,substitutions);
  for(const change of substitutions) {
    own.lineup=own.lineup.map(id=>id===change.outId?change.inId:id);
  }
  const allFixtures=fixturesForRound(game);
  const ownIndex=allFixtures.findIndex(({fixture})=>
    (fixture.homeId===pending.match.homeId&&fixture.awayId===pending.match.awayId));
  if(ownIndex<0||ownIndex!==pending.before.length)throw new Error('Saved half-time fixture order is invalid.');
  const home=game.clubs.find(club=>club.id===pending.match.homeId)!,away=game.clubs.find(club=>club.id===pending.match.awayId)!;
  const ownResult=simulateSecondHalf(home,away,rng,pending.match);
  const results=[...pending.before,ownResult];
  applyPlayerAfterMatch(game,home,ownResult,rng);
  applyPlayerAfterMatch(game,away,ownResult,rng);
  if(pending.originalChoices)restorePreMatchChoices(game,pending.originalChoices);
  for(let i=ownIndex+1;i<allFixtures.length;i++) {
    const {fixture}=allFixtures[i]!;
    const nextHome=game.clubs.find(club=>club.id===fixture.homeId)!,nextAway=game.clubs.find(club=>club.id===fixture.awayId)!;
    const result=simulateMatch(nextHome,nextAway,rng);
    results.push(result);
    applyPlayerAfterMatch(game,nextHome,result,rng);
    applyPlayerAfterMatch(game,nextAway,result,rng);
  }
  recordDerbyResults(game,results);
  recordLoanRound(game,rng);
  for(let i=0;i<allFixtures.length;i++) {
    const {league}=allFixtures[i]!,result=results[i]!;
    applyTableResult(league.table,result);
    countMatch(game.totals,result);countMatch(league.totals,result);
  }
  game.lastRound=results;
  game.recentResults=[...(game.recentResults??(game.lastMatch?[game.lastMatch]:[])),ownResult].slice(-3);
  game.lastMatch=ownResult;
  delete game.pendingRound;
  applyFinances(game,ownResult.homeId===game.ownClubId);
  updateSeasonObjectiveAfterRound(game,ownResult);
  if(game.cash<0)game.debtWarning=true;
  refreshMarket(game,rng);tickOffers(game,rng);
  game.round++;
  if(transferWindow(game))tickOffers(game,rng);
  advanceTransferMarket(game,rng);
  if(game.round===14) {
    if(pauseForReview)finalizeSeasonReview(game);
    else rolloverSeason(game);
  }
}
export function playRound(game:GameState,deferRollover=false):void {
  if(game.seasonReviewPending)throw new Error('Start the next season before playing another round.');
  if(game.pendingRound)throw new Error('Finish the current half-time decision before playing another round.');
  if(game.round===0) {
    assertAcademyAgeLimitResolved(game);
    releaseUndecidedAcademyCandidates(game);
  }
  const rng=gameRandom(game);
  const results:MatchResult[]=[];
  for(const league of game.leagues) for(const fixture of league.schedule[game.round]!) {
    const home=game.clubs.find(c=>c.id===fixture.homeId)!,away=game.clubs.find(c=>c.id===fixture.awayId)!;
    // Base venue advantage is already in the simulator. Ground upgrades add a modest bonus.
    let bonus=0;
    if(home.id===game.ownClubId) {
      openGroundAtHomeMatch(game,home.id);
        const fill=Math.min(1,clubCrowdDemand(game,home)/stadiumCapacity(game));
      bonus=stadiumHomeBonus(fill,stadiumTier(game));
    }
    const result=simulateMatch(home,away,rng,bonus);
    results.push(result); applyTableResult(league.table,result);
    applyPlayerAfterMatch(game,home,result,rng); applyPlayerAfterMatch(game,away,result,rng);
    countMatch(game.totals,result);countMatch(league.totals,result);
  }
  recordDerbyResults(game,results);
  recordLoanRound(game,rng);
  game.lastRound=results;
  const ownResult=results.find(r=>r.homeId===game.ownClubId||r.awayId===game.ownClubId)!;
  game.recentResults=[...(game.recentResults??(game.lastMatch?[game.lastMatch]:[])),ownResult].slice(-3);
  game.lastMatch=ownResult;
  applyFinances(game,game.lastMatch.homeId===game.ownClubId);
  updateSeasonObjectiveAfterRound(game,game.lastMatch);
  if(game.cash<0) game.debtWarning=true;
  refreshMarket(game,rng); tickOffers(game,rng);
  game.round++;
  if(transferWindow(game))tickOffers(game,rng);
  advanceTransferMarket(game,rng);
  if(game.round===14&&!deferRollover) rolloverSeason(game);
}
function recordDerbyResults(game:GameState,results:MatchResult[]):void {
  const own=ownClub(game);
  if(!own.rivalId)return;
  const history=game.derbyHistory??(game.derbyHistory=[]);
  for(const result of results) {
    const involvesRival=(result.homeId===own.id&&result.awayId===own.rivalId)
      ||(result.awayId===own.id&&result.homeId===own.rivalId);
    if(!involvesRival||history.some(item=>item.season===game.season&&item.round===game.round+1))continue;
    history.push({season:game.season,round:game.round+1,homeId:result.homeId,awayId:result.awayId,
      homeGoals:result.homeGoals,awayGoals:result.awayGoals});
  }
}
export function rolloverSeason(game:GameState):void {
  if(!game.seasonReviewPending)finalizeSeasonReview(game);
  startNextSeason(game);
}

function movementMap(game:GameState,rankings=game.leagues.map(league=>sortedTable(league.table))):Map<string,number> {
  const moves=new Map<string,number>();
  for(let lower=0;lower<game.leagues.length-1;lower++) {
    rankings[lower]!.slice(0,2).forEach(row=>moves.set(row.clubId,lower+1));
    rankings[lower+1]!.slice(-2).forEach(row=>moves.set(row.clubId,lower));
  }
  return moves;
}
function predictedObjectiveTitle(game:GameState,division:number,moves:Map<string,number>):string {
  const own=ownClub(game);
  const ranked=game.clubs.filter(club=>(moves.get(club.id)??club.division)===division)
    .sort((a,b)=>clubSnapshot(b).overall-clubSnapshot(a).overall||a.id.localeCompare(b.id));
  const expectedRank=ranked.findIndex(club=>club.id===own.id)+1;
  if(expectedRank===1)return 'Win the league title';
  if(expectedRank===2)return division<game.leagues.length-1?'Earn promotion':'Finish in the top two';
  if(expectedRank<=5)return 'Finish in the top half';
  return division===0?'Finish 6th or higher':'Avoid the bottom two';
}
function boardQuote(oldDivision:number,newDivision:number,nextObjectiveTitle:string):string {
  if(newDivision>oldDivision)return `The board are pleased with promotion. Next season, they expect you to ${nextObjectiveTitle.toLocaleLowerCase('en-GB')}.`;
  if(newDivision<oldDivision)return `The board expect a response after relegation: ${nextObjectiveTitle.toLocaleLowerCase('en-GB')}.`;
  return `The board have set next season's target: ${nextObjectiveTitle.toLocaleLowerCase('en-GB')}.`;
}
export function calculateSeasonAwards(game:GameState,division=game.division) {
  const divisionByClub=new Map(game.clubs.map(club=>[club.id,club.division]));
  const allPlayers=game.clubs.flatMap(club=>club.squad);
  const awardFor=(player:typeof allPlayers[number],lines:PlayerSeasonStats[],clubName:string):SeasonAward=>{
    const appearances=lines.reduce((sum,line)=>sum+line.appearances,0);
    const goals=lines.reduce((sum,line)=>sum+line.goals,0);
    const ratingTotal=lines.reduce((sum,line)=>sum+line.ratingTotal,0);
    return {
      playerId:player.id,playerName:player.name,clubName,
      age:player.age,overall:player.overall,appearances,goals,
      averageRating:appearances?Math.round(ratingTotal/appearances*10)/10:0,
    };
  };
  const players=allPlayers.map(player=>{
    const lines=player.seasonStats.filter(line=>line.season===game.season&&divisionByClub.get(line.clubId)===division);
    if(!lines.length)return null;
    const clubName=game.clubs.find(club=>club.squad.some(item=>item.id===player.id))?.name??lines[0]!.clubName;
    return awardFor(player,lines,clubName);
  }).filter((item):item is SeasonAward=>item!==null);
  const own=ownClub(game);
  const ownPlayers=own.squad.map(player=>{
    const lines=player.seasonStats.filter(line=>line.season===game.season&&line.clubId===own.id);
    return lines.length?awardFor(player,lines,own.name):null;
  }).filter((item):item is SeasonAward=>item!==null);
  const byRating=(a:SeasonAward,b:SeasonAward)=>
    b.averageRating-a.averageRating||b.appearances-a.appearances||b.goals-a.goals||a.playerId-b.playerId;
  const playerOfSeason=[...players].filter(player=>player.appearances>=7).sort(byRating)[0]??null;
  const topScorer=[...players].filter(player=>player.appearances>0&&player.goals>0)
    .sort((a,b)=>b.goals-a.goals||byRating(a,b))[0]??null;
  const youngPlayer=[...players].filter(player=>player.age<=21&&player.appearances>=5).sort(byRating)[0]??null;
  const yourPlayerOfSeason=[...ownPlayers].filter(player=>player.appearances>=7).sort(byRating)[0]??null;
  return {playerOfSeason,topScorer,youngPlayer,yourPlayerOfSeason};
}
export function finalizeSeasonReview(game:GameState):void {
  if(game.seasonReviewPending)throw new Error('This season already has an open review.');
  if(game.round!==14||game.leagues.some(league=>league.table.some(row=>row.p!==14))) {
    throw new Error('Finish all 14 rounds in all four divisions before the season review.');
  }
  const rng=gameRandom(game),rankings=game.leagues.map(league=>sortedTable(league.table));
  const oldDivision=game.division;
  const position=rankings[oldDivision]!.findIndex(row=>row.clubId===game.ownClubId)+1;
  const moves=movementMap(game,rankings),newDivision=moves.get(game.ownClubId)??oldDivision;
  const objectiveReview=settleSeasonObjectives(game,position);
  const aiClubs=game.clubs.filter(club=>club.id!==game.ownClubId).map(clubSnapshot);
  const topAiClubs=rankings[oldDivision]!.filter(row=>row.clubId!==game.ownClubId).slice(0,3)
    .map(row=>clubSnapshot(game.clubs.find(club=>club.id===row.clubId)!));
  const divisionStats=game.leagues.map(league=>({division:league.division,games:league.totals.games,goals:league.totals.goals}));
  let seasonDebtWarning=Boolean(game.debtWarning)||game.cash<0;
  const prize=prizeMoney(oldDivision,position),promotion=newDivision>oldDivision?promotionBonus(newDivision):0;
  game.cash+=prize+promotion;
  if(prize)game.ledger.push({season:game.season,round:14,description:`Division prize · ${position}${position===1?'st':position===2?'nd':position===3?'rd':'th'}`,amount:prize});
  if(promotion)game.ledger.push({season:game.season,round:14,description:'Promotion bonus',amount:promotion});
  settleGroundLoanRepayments(game);
  seasonDebtWarning=Boolean(game.debtWarning)||game.cash<0;

  const awards=calculateSeasonAwards(game,oldDivision);
  const own=ownClub(game),before=new Map(own.squad.map(player=>[player.id,{name:player.name,overall:player.overall}]));
  const ownRetirements:string[]=[];
  let retired=0;
  const loanedFirstTeamIds=new Set(game.academy.loans.filter(loan=>loan.source==='first_team').map(loan=>loan.playerId));
  rolloverAcademy(game,rng);
  for(const club of game.clubs) {
    const training=club.id===game.ownClubId?Number(hasFacility(game,'trainingPitch'))+Number(hasFacility(game,'indoorTraining')):0;
    const potentialWidth=club.id===game.ownClubId
      ?(player:typeof club.squad[number])=>potentialRangeWidth(player.age+1,hasFacility(game,'scouting'))
      :undefined;
    const retirees=club.squad.filter(player=>agePlayer(
      player,rng,training,loanedFirstTeamIds.has(player.id)?'none':'normal',potentialWidth?.(player),
    ));
    retired+=retirees.length;
    if(club.id===game.ownClubId)ownRetirements.push(...retirees.map(player=>player.name));
    club.squad=club.squad.filter(player=>!retirees.includes(player));
    if(club.id===game.ownClubId) {
      for(const player of retirees)game.ledger.push({season:game.season,round:14,description:`${player.name} retired at ${player.age}`,amount:0});
      club.lineup=autoLineup(club);
      game.listings=game.listings.filter(listing=>club.squad.some(player=>player.id===listing.playerId));
    }
  }
  const development=own.squad.map(player=>{
    const old=before.get(player.id);
    return old?{playerId:player.id,playerName:old.name,before:old.overall,after:player.overall}:null;
  }).filter((item):item is NonNullable<typeof item>=>item!==null&&item.before!==item.after)
    .sort((a,b)=>Math.abs(b.after-b.before)-Math.abs(a.after-a.before)||a.playerId-b.playerId).slice(0,6);
  const finalTables=rankings.map((rows,division)=>({
    division,rows:rows.map((row,index)=>{
      const target=moves.get(row.clubId)??division;
      const club=game.clubs.find(item=>item.id===row.clubId)!;
      return {...row,name:club.name,division,movement:target>division?'promoted' as const:target<division?'relegated' as const:'none' as const};
    }),
  }));
  const champions=rankings.map((rows,division)=>({
    division,clubId:rows[0]!.clubId,clubName:game.clubs.find(club=>club.id===rows[0]!.clubId)!.name,
  }));
  const nationalLeaguePromotions=rankings[0]!.slice(0,2).map(row=>({
    clubId:row.clubId,clubName:game.clubs.find(club=>club.id===row.clubId)!.name,
  }));
  const nextObjectiveTitle=predictedObjectiveTitle(game,newDivision,moves);
  const expiringContracts=own.squad.filter(player=>player.contract.endSeason<=game.season).map(player=>({
    playerId:player.id,playerName:player.name,weeklyWage:player.contract.weeklyWage,
    status:player.contract.leaveAtExpiry?'leaving' as const:'pending' as const,
  }));
  const ledger=game.ledger.filter(entry=>entry.season===game.season);
  const startingCash=game.seasonStartingCash??game.cash;
  const review:SeasonReview={
    season:game.season,division:oldDivision,newDivision,position,finalTables,champions,nationalLeaguePromotions,
    objectiveReview,boardQuote:boardQuote(oldDivision,newDivision,nextObjectiveTitle),nextObjectiveTitle,
    ledger,startingCash,cashChange:game.cash-startingCash,endingCash:game.cash,awards,development,
    retirements:ownRetirements,expiringContracts,
    academyCandidates:0,academySpaces:0,
    incomingBids:game.incomingBids.filter(bid=>bid.status==='waiting'||bid.status==='countered').length,
    transferWindowLabel:`Summer window stays open until you start season ${game.season+1}.`,
  };
  const average=averageAge(own.squad),clubOverall=clubSnapshot(own).overall;
  game.summaries.push({
    season:game.season,division:oldDivision,position,cash:game.cash,averageAge:average,...game.totals,
    topAiClubs,aiClubs,divisionStats,retired,clubOverall,prizeMoney:prize,promotionBonus:promotion,
    debtWarning:seasonDebtWarning,forcedSale:null,forcedSaleAmount:0,objectiveReview,
    outcome:newDivision>oldDivision?'Promoted':newDivision<oldDivision?'Relegated':'Stayed in division',
  });
  game.lastSeasonReview=review;
  game.seasonReviewPending=true;
  generateAcademyIntake(game,rng,game.season+1);
  review.academyCandidates=game.academy.candidates.length;
  review.academySpaces=Math.max(0,academyCapacity(game.academy.level)-game.academy.players.length);
}
function syncReviewContractStatuses(game:GameState):void {
  const review=game.lastSeasonReview;
  if(!review)return;
  const own=ownClub(game);
  review.expiringContracts=review.expiringContracts.map(entry=>{
    const player=own.squad.find(item=>item.id===entry.playerId);
    if(!player)return {...entry,status:'leaving'};
    if(player.contract.leaveAtExpiry)return {...entry,status:'leaving'};
    if(player.contract.endSeason>review.season)return {...entry,status:'renewed'};
    return entry;
  });
}
export function startNextSeason(game:GameState):void {
  if(!game.seasonReviewPending||!game.lastSeasonReview)throw new Error('Finish the season review before starting the next season.');
  assertAcademyAgeLimitResolved(game);
  const rng=gameRandom(game),rankings=game.leagues.map(league=>sortedTable(league.table));
  const moves=movementMap(game,rankings),previousDivisions=new Map(game.clubs.map(club=>[club.id,club.division]));
  const oldDivision=game.division,newDivision=moves.get(game.ownClubId)??oldDivision;
  const departedThisSeason=new Map<string,Set<number>>();
  const pricedForNextDivision=new Set(game.preContracts
    .filter(entry=>entry.season<=game.season+1).map(entry=>entry.playerId));
  syncReviewContractStatuses(game);
  for(const club of game.clubs) {
    const targetDivision=moves.get(club.id)??club.division;
    const retained:typeof club.squad=[];
    for(const player of club.squad) {
      const preContracted=game.preContracts.some(entry=>
        entry.playerId===player.id&&entry.fromClubId===club.id&&entry.season<=game.season+1,
      );
      if(player.contract.endSeason>game.season||preContracted) {
        retained.push(player);
        continue;
      }
      const goodAiPlayer=club.id!==game.ownClubId&&
        player.overall>=(game.aiQualityTargets?.[targetDivision]??player.overall)-3;
      if(club.id!==game.ownClubId&&rng()<(goodAiPlayer ? .88 : .3)) {
        const demand=renewalDemand(player,targetDivision);
        player.contract=createPlayerContract(player,game.season+1,targetDivision,demand);
        pricedForNextDivision.add(player.id);
        retained.push(player);
      } else {
        player.onLoan=false;
        player.contract.leaveAtExpiry=false;
        game.freeAgents.push(player);
        const departed=departedThisSeason.get(club.id)??new Set<number>();
        departed.add(player.id);
        departedThisSeason.set(club.id,departed);
      }
    }
    club.squad=retained;
  }
  syncReviewContractStatuses(game);
  resolvePreContractsAtRollover(game,moves);
  for(const club of game.clubs)club.division=moves.get(club.id)??club.division;
  game.division=newDivision;
  for(const club of game.clubs) {
    const previousDivision=previousDivisions.get(club.id)!;
    if(club.division!==previousDivision) {
      for(const player of club.squad)if(!pricedForNextDivision.has(player.id)) {
        scalePlayerWageForDivisionChange(player,previousDivision,club.division);
      }
    }
  }
  const divisionAverages=game.leagues.map((_,division)=>{
    const players=game.clubs.filter(club=>club.division===division).flatMap(club=>club.squad);
    return players.length
      ?players.reduce((sum,player)=>sum+player.overall,0)/players.length
      :(game.aiQualityTargets??DEFAULT_AI_TARGETS)[division]!;
  });
  for(const club of game.clubs) {
    fillClubFromFreeAgents(game,club,club.division,game.season+1,divisionAverages[club.division],
      departedThisSeason.get(club.id));
    if(club.id!==game.ownClubId)recruitAiClub(game,club,rng,club.division);
  }
  const own=ownClub(game);
  const annualIncome=projectedClubSeasonEconomics(game,own).annualIncome;
  const academyPayroll=14*academyWages(game);
  const squadPayroll=own.squad.filter(player=>!player.onLoan)
    .reduce((sum,player)=>sum+player.contract.weeklyWage,0);
  const permittedSquadPayroll=Math.max(0,annualIncome*MAX_CLUB_WAGE_SHARE-academyPayroll)/14;
  if(squadPayroll>permittedSquadPayroll) {
    const adjustment=permittedSquadPayroll/squadPayroll;
    for(const player of own.squad)if(!player.onLoan) {
      player.contract.weeklyWage=Math.floor(player.contract.weeklyWage*adjustment/50)*50;
    }
  }
  own.lineup=autoLineup(own);
  let forcedSale:string|null=null,forcedSaleAmount=0;
  game.season++;game.round=0;
  if(game.cash<0) {
    const mostValuable=[...own.squad].sort((a,b)=>
      playerValueForDivision(b,own.division)-playerValueForDivision(a,own.division)||a.id-b.id,
    )[0];
    if(mostValuable) {
      const sale=transferPlayerToAi(game,mostValuable.id,'board');
      forcedSaleAmount=sale.amount;
      forcedSale=`${sale.playerName} → ${sale.buyerName} (£${sale.amount.toLocaleString('en-GB')})`;
      fillClubFromFreeAgents(game,own,newDivision,game.season,divisionAverages[newDivision]);
      own.lineup=autoLineup(own);
    }
    refreshSquadRoles(own);
  }
  game.totals=emptyTotals();
  game.debtWarning=false;
  game.leagues=freshLeagues(game.clubs);
  game.market=[];refreshMarket(game,rng);
  if(game.academy.intakeSeason!==game.season)generateAcademyIntake(game,rng,game.season);
  game.objectives=assignSeasonObjectives(game);
  game.lastSeasonReview.nextObjectiveTitle=game.objectives.main.title;
  game.lastSeasonReview.boardQuote=boardQuote(oldDivision,newDivision,game.objectives.main.title);
  game.lastSeasonReview.transferWindowLabel=`Summer window opened for season ${game.season}.`;
  game.seasonReviewPending=false;
  game.seasonStartingCash=game.cash;
  const summary=game.summaries.at(-1);
  if(summary) {
    summary.cash=game.cash;summary.averageAge=averageAge(own.squad);summary.clubOverall=clubSnapshot(own).overall;
    summary.forcedSale=forcedSale;summary.forcedSaleAmount=forcedSaleAmount;
  }
  advanceTransferMarket(game,rng);
}

/** Preserve the existing eight-club career; add only the missing world divisions.
 * Historical seasons stay explicitly partial: no invented retrospective AI rankings.
 */
export function migrateLegacyGame(old:LegacyGameState):any {
  const {table,schedule,market,...rest}=old;
  const development=migrateLegacyDevelopment(old.progressIndex);
  const finance=(season:number)=>{
    const ledger=old.ledger.filter(e=>e.season===season);
    const totalWages=-ledger.filter(e=>e.description==='Matchday wages').reduce((s,e)=>s+e.amount,0);
    const totalIncome=ledger.filter(e=>['Home ticket receipts','Away allocation','Sponsorship & commercial','Club Store'].includes(e.description)).reduce((s,e)=>s+e.amount,0);
    const totalOperatingCosts=-ledger.filter(e=>e.description==='Venue operating costs').reduce((s,e)=>s+e.amount,0);
    return {totalIncome,totalWages,totalOperatingCosts};
  };
  const game:any={...rest,...development,version:6,clubs:[],leagues:[],freeAgents:[],shortlist:[],derbyHistory:[],
    transferBids:[],incomingBids:[],preContracts:[],
    aiQualityTargets:old.aiQualityTargets??[62,69,76],
    market:market.map(item=>({...item,player:{
      ...item.player,contract:item.player.contract??createPlayerContract(item.player,old.season,old.division+1,{
        weeklyWage:legacyWeeklyWageForOverall(item.player.overall,old.division+1),
      }),
      seasonStats:item.player.seasonStats??[],
    }})),
    academy:createAcademyState(development.facilities.includes('academy')?1:0),
    totals:{...old.totals,...finance(old.season)},
    objectives:{
      season:old.season,
      main:{id:'initial',kind:'position',title:'',target:8,progress:8,completed:true},
      side:{id:'initial',kind:'clean_sheets',title:'',target:1,progress:0,completed:false},
    },
    summaries:old.summaries.map(s=>({...s,...finance(s.season),topAiClubs:[],aiClubs:[],divisionStats:[{division:s.division,games:s.games,goals:s.goals}],
      prizeMoney:0,promotionBonus:0,debtWarning:false,forcedSale:null,forcedSaleAmount:0})),
  };
  const styleFromTempo={Defensive:'High press',Balanced:'Possession',Attacking:'Counter-attack'} as const;
  game.clubs=old.clubs.map(club=>{
    const {tempo,...rest}=club;
    const next={...rest,division:old.division,style:styleFromTempo[tempo],
      squad:club.squad.map((player:LegacyPlayer)=>({
        ...player,contract:player.contract??createPlayerContract(player,old.season,old.division+1,{
          weeklyWage:legacyWeeklyWageForOverall(player.overall,old.division+1),
        }),
        seasonStats:player.seasonStats??[],
      }))};
    return next;
  });
  game.debtWarning=false;
  const rng=seededRandom((old.rng^0x6a09e667)>>>0);
  const missing=[0,1,2].filter(d=>d!==old.division);
  for(let i=8;i<24;i++) {
    const division=missing[Math.floor((i-8)/8)]!;
    const club=generateClub(game,rng,i,division);
    for(const player of club.squad)player.contract.weeklyWage=legacyWeeklyWageForOverall(player.overall,division+1);
    game.clubs.push(club);
  }
  game.leagues=[0,1,2].map(division=>{
    const ids=game.clubs.filter((club:Club)=>club.division===division).map((club:Club)=>club.id);
    return {division,table:ids.map((clubId:string)=>({clubId,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0})),
      schedule:createSchedule(ids),totals:emptyMatchTotals()};
  });
  const own=divisionState(game);own.table=table;own.schedule=schedule;own.totals={...emptyMatchTotals(),...old.totals};
  // Catch the two added divisions up to the saved round with the normal simulator.
  // The original clubs, table, cash and stored career RNG are untouched.
  const legacyLeagues=game.leagues as GameState['leagues'],legacyClubs=game.clubs as Club[];
  for(let round=0;round<old.round;round++) for(const league of legacyLeagues.filter(item=>item.division!==old.division)) {
    for(const f of league.schedule[round]!) {
      const home=legacyClubs.find(club=>club.id===f.homeId)!,away=legacyClubs.find(club=>club.id===f.awayId)!;
      const result=simulateMatch(home,away,rng);
      applyTableResult(league.table,result);countMatch(league.totals,result);countMatch(game.totals,result);
      applyPlayerAfterMatch(game,home,result,rng,false);applyPlayerAfterMatch(game,away,result,rng,false);
    }
  }
  assignInitialClubIdentities(game.clubs,game.ownClubId,old.rng);
  game.listings=(game.listings as GameState['listings']).map(listing=>{
    const listed=ownClub(game).squad.find(player=>player.id===listing.playerId);
    return {...listing,askingPrice:listing.askingPrice??(
      listed?playerValueForDivision(listed,ownClub(game).division):0
    )};
  });
  return game;
}
