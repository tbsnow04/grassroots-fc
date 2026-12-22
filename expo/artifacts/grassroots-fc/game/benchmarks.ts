import { createGame, finalizeSeasonReview, ownClub, playRound, rolloverSeason, startNextSeason } from './game';
import { freshLeagues } from './world';
import { ATTRIBUTES, agePlayer, createPlayer, narrowPotentialRange, overallRating, potentialRangeFor, potentialRangeWidth } from './players';
import { autoLineup } from './lineup';
import { gameRandom, integer, seededRandom } from './random';
import { simulateFirstHalf, simulateMatch, simulateSecondHalf } from './sim';
import { tacticalFit } from './tactics';
import {
  buildFacility, buildGround, clubCrowdDemand, DIVISION_CROWD_BASELINES,
  FACILITIES, loanEligibility, progressionCost, PROGRESSION, stageRequirements,
  stadiumHomeBonus, STADIUM_COSTS,
} from './progression';
import { matchdayBudget, projectedClubSeasonEconomics } from './finances';
import { projectedAiClubSeasonEconomics } from './aiEconomy';
import {
  createPlayerContract, renewalDemand, scaleContractWagesForDivisionChange,
} from './contracts';
import { DIVISIONS, promotionBonus, prizeMoney, sortedTable } from './league';
import type { Club, Formation, PlayStyle } from './types';
import { assignSeasonObjectives, settleSeasonObjectives } from './objectives';
import {
  acceptLoanOffer, academyCapacity, academySigningSlots, createAcademyState,
  createLoanOffers, developPlayer, generateAcademyIntake,
  releaseAcademyPlayer, releaseAllAcademyCandidates, rolloverAcademy,
  scoutAcademyCandidate, signAcademyCandidate, upgradeAcademy,
} from './academy';
import type { AcademyPlayer, LoanPlayingTime } from './types';

const FITTING_GROUND_PROGRESS_INDEX=[0,1,2,4] as const;
export function benchmarkTeams(rating=60):[Club,Club] {
  const game=createGame(20261202),home:Club=JSON.parse(JSON.stringify(game.clubs[0]));
  home.id='benchmark-home';home.name='Benchmark Home';
  home.squad.forEach(p=>{ATTRIBUTES.forEach(k=>{p[k]=rating;});p.overall=overallRating(p);});
  home.formation='4-4-2';home.style='Possession';home.lineup=autoLineup(home);
  const away:Club=JSON.parse(JSON.stringify(home));away.id='benchmark-away';away.name='Benchmark Away';
  away.squad.forEach(p=>{p.id+=10000;});away.formation='4-4-2';away.style='Possession';away.lineup=autoLineup(away);
  return [home,away];
}
export type SquadArchetype='balanced'|'strong DEF'|'strong MID'|'strong FWD'|'fast';
const FORMATIONS:Formation[]=['4-4-2','4-3-3','5-3-2'];
const STYLES:PlayStyle[]=['Possession','Counter-attack','High press'];
export function tacticExpectation(type:SquadArchetype):{formation:Formation;style:PlayStyle} {
  if(type==='strong DEF')return {formation:'5-3-2',style:'High press'};
  if(type==='strong MID')return {formation:'4-4-2',style:'Possession'};
  if(type==='strong FWD')return {formation:'4-3-3',style:'Counter-attack'};
  if(type==='fast')return {formation:'4-3-3',style:'Counter-attack'};
  return {formation:'4-4-2',style:'Possession'};
}
function archetypeTeam(type:SquadArchetype):[Club,Club] {
  const [team,opponent]=benchmarkTeams();
  if(type!=='balanced') {
    for(const p of team.squad) {
      if(type==='fast')p.speed+=10;
      else if(p.position===type.slice(7)) {
        for(const attr of ['passing','shooting','tackling','speed','stamina','composure'] as const)p[attr]+=10;
        if(type==='strong DEF'){p.tackling+=6;p.stamina+=6;}
        if(type==='strong MID'){p.passing+=6;p.composure+=6;}
        if(type==='strong FWD'){p.shooting+=6;p.speed+=6;}
      }
      p.overall=overallRating(p);
    }
  }
  team.lineup=autoLineup(team);
  return [team,opponent];
}
export function runTacticsMatrix(games=4000,seed=20261203) {
  const rows:{squad:SquadArchetype;formation:Formation;style:PlayStyle;games:number;points:number;pointsPerGame:number;
    goalsFor:number;goalsAgainst:number;avgFor:number;avgAgainst:number;shotsFor:number;shotsAgainst:number;
    avgShotsFor:number;avgShotsAgainst:number;wins:number;draws:number;losses:number}[]=[];
  for(const squad of ['balanced','strong DEF','strong MID','strong FWD','fast'] as SquadArchetype[]) {
    for(const formation of FORMATIONS) for(const style of STYLES) {
      const [team,opponent]=archetypeTeam(squad);
      team.formation=formation;team.style=style;team.lineup=autoLineup(team);
      let points=0,wins=0,draws=0,losses=0,goalsFor=0,goalsAgainst=0,shotsFor=0,shotsAgainst=0;
      for(let i=0;i<games;i++) {
        // Pair each tactical cell on the same per-game seed instead of letting
        // variable event counts drift the random stream across later trials.
        const rng=seededRandom(seed+i);
        const isHome=i%2===0,r=simulateMatch(isHome?team:opponent,isHome?opponent:team,rng);
        const scored=isHome?r.homeGoals:r.awayGoals,conceded=isHome?r.awayGoals:r.homeGoals;
        goalsFor+=scored;goalsAgainst+=conceded;
        shotsFor+=isHome?r.homeShots:r.awayShots;shotsAgainst+=isHome?r.awayShots:r.homeShots;
        if(scored>conceded){wins++;points+=3;}else if(scored===conceded){draws++;points++;}else losses++;
      }
      rows.push({squad,formation,style,games,points,pointsPerGame:points/games,goalsFor,goalsAgainst,
        avgFor:goalsFor/games,avgAgainst:goalsAgainst/games,shotsFor,shotsAgainst,
        avgShotsFor:shotsFor/games,avgShotsAgainst:shotsAgainst/games,wins,draws,losses});
    }
  }
  return {seed,gamesPerCombination:games,opponent:'balanced 60-OVR, 4-4-2 Possession; 2,000 games at each venue',rows};
}

export function runTacticalFitValidation(games=1500,seed=20261207,squadCount=24) {
  const formations:Formation[]=['4-4-2','4-3-3','5-3-2'];
  const styles:PlayStyle[]=['Possession','Counter-attack','High press'];
  const rows:{squad:number;predictedBest:{formation:Formation;style:PlayStyle};measuredBest:{formation:Formation;style:PlayStyle};
    predictedPointsPerGame:number;bestPointsPerGame:number;gap:number;withinTolerance:boolean}[]=[];

  for(let squadIndex=0;squadIndex<squadCount;squadIndex++) {
    const [team]=benchmarkTeams(60);
    const attributeRng=seededRandom(seed+squadIndex*1009);
    team.id=`fit-squad-${squadIndex}`;team.name=`Fit Squad ${squadIndex+1}`;
    for(const player of team.squad) {
      for(const attribute of ATTRIBUTES)player[attribute]=Math.max(35,Math.min(85,60+integer(attributeRng,-14,14)));
      player.overall=overallRating(player);
    }
    team.lineup=autoLineup(team);
    const opponentRating=Math.round(team.squad.reduce((sum,player)=>sum+player.overall,0)/team.squad.length);
    const [,opponent]=benchmarkTeams(opponentRating);
    const predicted=tacticalFit(team).best;
    const measured:{formation:Formation;style:PlayStyle;pointsPerGame:number}[]=[];
    for(const formation of formations)for(const style of styles) {
      team.formation=formation;team.style=style;team.lineup=autoLineup(team);
      let points=0;
      for(let game=0;game<games;game++) {
        const rng=seededRandom(seed+100_000+squadIndex*games+game);
        const isHome=game%2===0;
        const result=simulateMatch(isHome?team:opponent,isHome?opponent:team,rng);
        const scored=isHome?result.homeGoals:result.awayGoals;
        const conceded=isHome?result.awayGoals:result.homeGoals;
        if(scored>conceded)points+=3;
        else if(scored===conceded)points++;
      }
      measured.push({formation,style,pointsPerGame:points/games});
    }
    const best=[...measured].sort((a,b)=>b.pointsPerGame-a.pointsPerGame)[0]!;
    const predictedResult=measured.find(item=>item.formation===predicted.formation&&item.style===predicted.style)!;
    const gap=best.pointsPerGame-predictedResult.pointsPerGame;
    rows.push({squad:squadIndex+1,predictedBest:predicted,measuredBest:{formation:best.formation,style:best.style},
      predictedPointsPerGame:predictedResult.pointsPerGame,bestPointsPerGame:best.pointsPerGame,gap,
      withinTolerance:gap<=.05});
  }
  return {seed,squads:squadCount,gamesPerCombination:games,combinations:formations.length*styles.length,
    opponent:'Balanced squad at each generated squad’s rounded average OVR, 4-4-2 Possession; venues alternated evenly',
    withinTolerance:rows.filter(row=>row.withinTolerance).length,requiredWithinTolerance:20,rows};
}

export function runHalfTimeTacticComparison(games=2000,seed=20261215) {
  const [team,opponent]=archetypeTeam('strong FWD');
  const fit=tacticalFit(team);
  const best=fit.best;
  const poor=[...fit.combinations].sort((a,b)=>a.score-b.score)[0]!;
  let bestPoints=0,poorPoints=0,bestGoalsFor=0,bestGoalsAgainst=0,poorGoalsFor=0,poorGoalsAgainst=0;
  for(let game=0;game<games;game++) {
    team.formation='4-4-2';team.style='Possession';team.lineup=autoLineup(team);
    const isHome=game%2===0;
    const home=isHome?team:opponent,away=isHome?opponent:team;
    const bestRng=seededRandom(seed+game),poorRng=seededRandom(seed+game);
    const bestState=simulateFirstHalf(home,away,bestRng);
    const poorState=simulateFirstHalf(home,away,poorRng);
    const firstHomeGoals=bestState.homeGoals,firstAwayGoals=bestState.awayGoals;
    team.formation=best.formation;team.style=best.style;
    const bestResult=simulateSecondHalf(home,away,bestRng,bestState);
    team.formation=poor.formation;team.style=poor.style;
    const poorResult=simulateSecondHalf(home,away,poorRng,poorState);
    const bestFor=isHome?bestResult.homeGoals-firstHomeGoals:bestResult.awayGoals-firstAwayGoals;
    const bestAgainst=isHome?bestResult.awayGoals-firstAwayGoals:bestResult.homeGoals-firstHomeGoals;
    const poorFor=isHome?poorResult.homeGoals-firstHomeGoals:poorResult.awayGoals-firstAwayGoals;
    const poorAgainst=isHome?poorResult.awayGoals-firstAwayGoals:poorResult.homeGoals-firstHomeGoals;
    bestGoalsFor+=bestFor;bestGoalsAgainst+=bestAgainst;poorGoalsFor+=poorFor;poorGoalsAgainst+=poorAgainst;
    if(bestFor>bestAgainst)bestPoints+=3;else if(bestFor===bestAgainst)bestPoints++;
    if(poorFor>poorAgainst)poorPoints+=3;else if(poorFor===poorAgainst)poorPoints++;
  }
  return {
    seed,games,team:'strong FWD',bestTactic:best,poorTactic:{formation:poor.formation,style:poor.style},
    bestSecondHalf:{points:bestPoints,pointsPerGame:bestPoints/games,goalsFor:bestGoalsFor/games,goalsAgainst:bestGoalsAgainst/games},
    poorSecondHalf:{points:poorPoints,pointsPerGame:poorPoints/games,goalsFor:poorGoalsFor/games,goalsAgainst:poorGoalsAgainst/games},
    improvementPointsPerGame:(bestPoints-poorPoints)/games,
  };
}

export function runStadium(games=20000,seed=20261204) {
  const [home,away]=benchmarkTeams();
  const measure=(bonus:number)=>{
    const rng=seededRandom(seed);let wins=0,draws=0,losses=0,goalsFor=0,goalsAgainst=0;
    for(let i=0;i<games;i++) {
      const r=simulateMatch(home,away,rng,bonus);goalsFor+=r.homeGoals;goalsAgainst+=r.awayGoals;
      if(r.homeGoals>r.awayGoals)wins++;else if(r.homeGoals===r.awayGoals)draws++;else losses++;
    }
    return {bonus,games,wins,draws,losses,winPct:wins/games*100,avgFor:goalsFor/games,avgAgainst:goalsAgainst/games};
  };
  const baseline=measure(stadiumHomeBonus(0,0)),fullTier7=measure(stadiumHomeBonus(1,7));
  return {seed,baseline,fullTier7,homeWinIncreasePoints:fullTier7.winPct-baseline.winPct};
}
export function runDivisionHealth(seasons=20,seed=20261202) {
  const game=createGame(seed);
  for(let i=0;i<seasons*14;i++)playRound(game);
  const rows=game.summaries.map(s=>({
    season:s.season,divisions:DIVISIONS.map((_,division)=>{
      const clubs=s.aiClubs.filter(c=>c.division===division);
      const total=clubs.reduce((sum,c)=>sum+c.overall,0);
      const includesPlayer=s.division===division;
      const aiTarget=game.aiQualityTargets?.[division]??total/clubs.length;
      return {division,clubs:clubs.length,overall:total/clubs.length,
        allClubOverall:(total+(includesPlayer?s.clubOverall!:0))/8,
        allClubTarget:(aiTarget*clubs.length
          +(includesPlayer?s.clubOverall!:0))/8};
    }),
  }));
  return {seed,seasons,definition:'AI clubs only; full-squad OVR before annual ageing/recruitment; actual promotion/relegation enabled',
    targets:game.aiQualityTargets,rows,signings:game.aiTransfers?.filter(t=>t.reason==='signing').length??0,
    vacancies:game.aiTransfers?.filter(t=>t.reason==='vacancy').length??0};
}

export function runPotentialRangeValidation(samples=5000,seed=20261240) {
  const game=createGame(seed);game.cash=1000000;
  buildFacility(game,'academy');upgradeAcademy(game);upgradeAcademy(game);upgradeAcademy(game);
  const rng=seededRandom(seed),candidates=[];
  while(candidates.length<samples) {
    generateAcademyIntake(game,rng);
    candidates.push(...game.academy.candidates);
  }
  const rows=candidates.slice(0,samples);
  let contained=0,scoutContained=0,ageContained=0;
  const offsets=rows.map(player=>{
    const initial=player.potentialRange;
    if(player.potential>=initial.min&&player.potential<=initial.max)contained++;
    const scouted=narrowPotentialRange(player.potential,initial,
      potentialRangeWidth(player.age,true),rng);
    if(scouted.min>=initial.min&&scouted.max<=initial.max&&
      player.potential>=scouted.min&&player.potential<=scouted.max)scoutContained++;
    const age17=narrowPotentialRange(player.potential,initial,potentialRangeWidth(17,false),rng);
    const age18=narrowPotentialRange(player.potential,age17,potentialRangeWidth(18,false),rng);
    if(age17.min>=initial.min&&age17.max<=initial.max&&age18.min>=age17.min&&age18.max<=age17.max&&
      player.potential>=age18.min&&player.potential<=age18.max)ageContained++;
    return player.potential-(initial.min+initial.max)/2;
  });
  const meanBias=offsets.reduce((sum,value)=>sum+value,0)/samples;
  const standardDeviation=Math.sqrt(offsets.reduce((sum,value)=>sum+(value-meanBias)**2,0)/samples);
  return {seed,samples,selection:'real generated Level-4 candidates, ages 15–16',
    truePotentialContained:contained,meanTrueMinusMidpoint:+meanBias.toFixed(3),
    standardDeviation:+standardDeviation.toFixed(3),scoutingNarrowingContained:scoutContained,
    ageNarrowingContained:ageContained};
}

function setScenarioPosition(game:ReturnType<typeof createGame>,position:number):void {
  // This budget scenario assumes a strong manager achieves the stated finish;
  // every fixture and its cashflow is still simulated from the seeded match engine.
  const league=game.leagues.find(item=>item.division===game.division)!;
  const ordered=league.table.filter(row=>row.clubId!==game.ownClubId);
  const points=position===2?[35,33,27,24,20,16,13,10]:[35,33,31,29,25,20,16,12];
  const records:Record<number,[number,number,number]>={ // wins, draws, losses
    35:[11,2,1],33:[10,3,1],31:[9,4,1],29:[9,2,3],27:[8,3,3],
    25:[7,4,3],24:[7,3,4],20:[6,2,6],16:[4,4,6],13:[4,1,9],12:[3,3,8],10:[3,1,10],
  };
  const ranking=Array.from({length:8},(_,rank)=>rank+1);
  const rows=(position===2?[...ranking.slice(0,1),2,...ranking.slice(2)]:[1,2,3,4,5,6,7,8]);
  let peerIndex=0;
  for(const rank of rows) {
    const row=rank===position?league.table.find(item=>item.clubId===game.ownClubId)!:ordered[peerIndex++]!;
    const total=points[rank-1]!;
    const [w,d,l]=records[total]!;
    Object.assign(row,{p:14,w,d,l,pts:total,gf:36-rank*2,ga:12+rank*2});
  }
}

export function runStadiumFinanceBenchmark(seeds=[20261241,20261242,20261243],seasons=10) {
  // Mirror the player's rule: optional spending may reach £0 but never trigger
  // the game's forced-sale safeguard by sending cash below zero.
  const managerCashReserve=15_000;
  const summarize=(game:ReturnType<typeof createGame>,seed:number,managed:boolean)=>{
    const seasonRows:{season:number;division:string;divisionIndex:number;position:number;operatingNet:number;
      prizesAndRewards:number;totalCashMovement:number;startingCash:number;endingCash:number;
      groundStage:string;stageIndex:number;loanBalance:number;forcedSale:string|null}[]=[];
    for(let index=0;index<seasons;index++) {
      const startingCash=game.cash,divisionIndex=game.division,division=DIVISIONS[divisionIndex]!.name;
      if(managed) {
        const nextIndex=game.progressIndex+1;
        const required=stageRequirements(nextIndex);
        for(const id of required) {
          if(id==='clubShop'&&game.facilities.includes('megastore'))continue;
          if(game.facilities.includes(id)||game.facilities.includes('clubShop')&&id==='clubShop')continue;
          const facility=FACILITIES.find(item=>item.id===id);
          if(facility&&game.cash-(facility.cost??0)>=managerCashReserve)buildFacility(game,id);
        }
      }
      for(let round=0;round<14;round++)playRound(game,true);
      finalizeSeasonReview(game);
      const review=game.lastSeasonReview!;
      if(managed&&game.progressIndex<PROGRESSION.length-1) {
        const missing=stageRequirements(game.progressIndex+1).filter(id=>
          id==='clubShop'
            ?!game.facilities.includes('clubShop')&&!game.facilities.includes('megastore')
            :!game.facilities.includes(id),
        );
        for(const id of missing) {
          const facility=FACILITIES.find(item=>item.id===id);
          if(facility&&game.cash-(facility.cost??0)>=managerCashReserve)buildFacility(game,id);
        }
        if(!missing.some(id=>!game.facilities.includes(id))) {
          const fullCost=progressionCost(game.progressIndex+1);
          if(game.cash-fullCost>=managerCashReserve)buildGround(game,'full');
          else {
            const offer=loanEligibility(game);
            if(offer.approved&&game.cash-offer.deposit>=managerCashReserve)buildGround(game,'loan');
          }
        }
      }
      const ledger=review.ledger;
      const prizesAndRewards=ledger.filter(entry=>
        /division prize|promotion bonus|objective reward/i.test(entry.description),
      ).reduce((sum,entry)=>sum+entry.amount,0);
      seasonRows.push({
        season:review.season,division,divisionIndex,position:review.position,
        operatingNet:game.summaries.at(-1)!.operatingNet,prizesAndRewards,
        totalCashMovement:game.cash-startingCash,startingCash,endingCash:game.cash,
        groundStage:PROGRESSION[game.progressIndex]!.label,stageIndex:game.progressIndex,
        loanBalance:game.groundLoans.reduce((sum,loan)=>sum+loan.remainingBalance,0),
        forcedSale:game.summaries.at(-1)!.forcedSale,
      });
      if(index<seasons-1) {
        startNextSeason(game);
        const row=seasonRows.at(-1)!,summary=game.summaries.at(-1)!;
        row.endingCash=game.cash;
        row.totalCashMovement=game.cash-row.startingCash;
        row.forcedSale=summary.forcedSale;
      }
    }
    const topTwoEntry=seasonRows.find(row=>row.divisionIndex>=2)?.season??null;
    const townGround=seasonRows.find(row=>row.stageIndex>=1)?.season??null;
    const grandGround=seasonRows.find(row=>row.stageIndex>=2)?.season??null;
    const fortress=seasonRows.find(row=>row.stageIndex>=3)?.season??null;
    const cathedral=seasonRows.find(row=>row.stageIndex>=4)?.season??null;
    const seasonsFromTopTwoToFortress=topTwoEntry!==null&&fortress!==null?fortress-topTwoEntry:null;
    return {seed,seasons:seasonRows,minimumCash:Math.min(...seasonRows.map(row=>row.endingCash)),
      unrecoverableDebt:seasonRows.some(row=>row.endingCash<0),
      forcedSales:seasonRows.filter(row=>row.forcedSale!==null).length,
      topTwoEntrySeason:topTwoEntry,
      townGroundSeason:townGround,grandGroundSeason:grandGround,cathedralSeason:cathedral,
      fortressSeason:fortress,
      seasonsFromTopTwoToFortress,
      fortressWithinTenSeasonsOfTopTwo:seasonsFromTopTwoToFortress!==null&&seasonsFromTopTwoToFortress<=10,
      fortressInTargetWindow:seasonsFromTopTwoToFortress!==null
        &&seasonsFromTopTwoToFortress>=8&&seasonsFromTopTwoToFortress<=10};
  };
  const configureDivision=(game:ReturnType<typeof createGame>,division:number)=>{
    const club=ownClub(game),previous=club.division;
    game.progressIndex=FITTING_GROUND_PROGRESS_INDEX[division]??4;
    if(previous!==division) {
      const swap=game.clubs.find(item=>item.division===division&&item.id!==club.id)!;
      swap.division=previous;club.division=division;
      scaleContractWagesForDivisionChange(club,previous,division);
    }
    game.division=division;game.leagues=freshLeagues(game.clubs);
    game.objectives=assignSeasonObjectives(game);
    game.objectives.side.progress=game.objectives.side.target;
    game.objectives.side.completed=true;
  };
  const divisionReports=DIVISIONS.map((division,d)=>{
    const samples=seeds.map(seed=>{
      const game=createGame(seed);configureDivision(game,d);
      for(let round=0;round<14;round++)playRound(game,true);
      finalizeSeasonReview(game);
      const review=game.lastSeasonReview!,summary=game.summaries.at(-1)!;
      const prizesAndRewards=review.ledger.filter(entry=>
        /division prize|promotion bonus|objective reward/i.test(entry.description),
      ).reduce((sum,entry)=>sum+entry.amount,0);
      return {seed,position:review.position,operatingNet:summary.operatingNet,
        prizesAndRewards,totalCashMovement:review.cashChange,endingCash:review.endingCash};
    });
    const mean=(key:'operatingNet'|'prizesAndRewards'|'totalCashMovement')=>
      samples.reduce((sum,row)=>sum+row[key],0)/samples.length;
    return {division:division.name,samples,meanOperatingNet:mean('operatingNet'),
      meanPrizesAndRewards:mean('prizesAndRewards'),meanTotalCashMovement:mean('totalCashMovement')};
  });
  const unmanaged=seeds.map(seed=>summarize(createGame(seed),seed,false));
  const autoManager=seeds.map(seed=>summarize(createGame(seed),seed,true));
  const crowdEconomics=DIVISIONS.map((division,d)=>{
    const samples=seeds.flatMap(seed=>{
      const game=createGame(seed);
      const positions=new Map(sortedTable(game.leagues.find(league=>league.division===d)!.table)
        .map((row,index)=>[row.clubId,index+1] as const));
      return game.clubs.filter(club=>club.division===d).map(club=>{
        const finances=club.id===game.ownClubId
          ?projectedClubSeasonEconomics(game,club):projectedAiClubSeasonEconomics(game,club);
        return {
          position:positions.get(club.id)??0,isPlayer:club.id===game.ownClubId,
          demand:clubCrowdDemand(game,club,false),attendance:finances.homeAttendance,
          capacity:finances.homeCapacity,annualIncome:finances.annualIncome,
          annualWages:finances.annualWages,operatingCosts:finances.operatingCosts,
          operatingNet:finances.operatingNet,
          wageShare:finances.wageShare,transferBudget:finances.transferBudget,
        };
      });
    });
    const mean=(key:'demand'|'attendance'|'capacity'|'annualIncome'|'annualWages'
      |'operatingCosts'|'operatingNet'|'wageShare'|'transferBudget')=>
      samples.reduce((sum,row)=>sum+row[key],0)/Math.max(1,samples.length);
    const wageShares=samples.map(row=>row.wageShare);
    const midTableAi=samples.filter(row=>row.position===5&&!row.isPlayer);
    const midTableAiWageShares=midTableAi.map(row=>row.wageShare);
    return {
      division:division.name,targetDemand:DIVISION_CROWD_BASELINES[d]!,
      clubs:samples.length,meanDemand:mean('demand'),meanAttendance:mean('attendance'),
      meanCapacity:mean('capacity'),meanFullness:samples.reduce((sum,row)=>
        sum+(row.capacity?row.attendance/row.capacity:0),0)/Math.max(1,samples.length),
      meanAnnualIncome:mean('annualIncome'),meanAnnualWages:mean('annualWages'),
      meanOperatingCosts:mean('operatingCosts'),meanOperatingNet:mean('operatingNet'),
      meanWageShare:mean('wageShare'),
      minWageShare:Math.min(...wageShares),maxWageShare:Math.max(...wageShares),
      midTableAiClubs:midTableAi.length,
      meanMidTableAiWageShare:midTableAiWageShares.reduce((sum,share)=>sum+share,0)/Math.max(1,midTableAi.length),
      minMidTableAiWageShare:Math.min(...midTableAiWageShares),
      maxMidTableAiWageShare:Math.max(...midTableAiWageShares),
      midTableAiWageShareWithinTarget:midTableAiWageShares.length>0
        &&midTableAiWageShares.every(share=>share>=.55&&share<=.70),
      operatingBreakEven:samples.every(row=>Math.abs(row.operatingNet)<=10_000),
      meanTransferBudget:mean('transferBudget'),
    };
  });
  return {
    seeds,seasons,
    definition:'Position-five division finance samples use a ground sized for their division. Operating net is matchday income (tickets, sponsorship and shop) less first-team, academy and venue costs. Prizes + rewards are league prizes, promotion bonuses and board objective rewards. Total cash movement is the actual season-end balance change, including transfers, academy costs, upgrades, deposits, loans and repayments. The benchmark auto-manager keeps a £15,000 cash reserve before optional purchases.',
    stageCosts:PROGRESSION.map((stage,index)=>({index,label:stage.label,cost:STADIUM_COSTS[index]??0,
      capacity:stage.id==='stadium-womens-ground'?12000:stage.capacity})),
    divisions:divisionReports,crowdEconomics,unmanaged,autoManager,
  };
}
export function runObjectiveCalibration(seeds=[20261221,20261222,20261223],seasons=20) {
  const rows=seeds.map(seed=>{
    const game=createGame(seed);
    let renewals=0;
    for(let season=0;season<seasons;season++) {
      for(let round=0;round<14;round++)playRound(game,round===13);
      for(const player of ownClub(game).squad) if(player.contract.endSeason<=game.season) {
        const demand=renewalDemand(player,game.division);
        player.contract.weeklyWage=Math.max(player.contract.weeklyWage,demand.weeklyWage);
        player.contract.endSeason=game.season+3;
        player.contract.attempts=0;
        player.contract.attemptsSeason=game.season;
        delete player.contract.talksClosedUntilSeason;
        renewals++;
      }
      rolloverSeason(game);
    }
    const reviews=game.summaries.slice(0,seasons).flatMap(summary=>summary.objectiveReview?[summary.objectiveReview]:[]);
    const completed=reviews.filter(review=>review.main.completed).length;
    return {seed,seasons:reviews.length,completed,renewals,completionRate:reviews.length?completed/reviews.length:0};
  });
  const completed=rows.reduce((sum,row)=>sum+row.completed,0),totalSeasons=rows.reduce((sum,row)=>sum+row.seasons,0);
  return {seeds,seasons,definition:'No purchases or tactical changes; expiring own-club contracts are routinely renewed at current wage or demand before rollover, without objective-specific actions.',
    completed,totalSeasons,overallCompletionRate:totalSeasons?completed/totalSeasons:0,rows};
}
export function runFinanceCheck(seeds=100) {
  const prepareDivision=(game:ReturnType<typeof createGame>,division:number)=>{
    const own=game.clubs.find(club=>club.id===game.ownClubId)!;
    const previousDivision=own.division;
    own.fanInterest=50;
    if(own.division!==division) {
      const swap=game.clubs.find(club=>club.division===division&&club.id!==own.id)!;
      swap.division=own.division;own.division=division;
    }
    scaleContractWagesForDivisionChange(own,previousDivision,division);
    game.division=division;
    game.leagues=freshLeagues(game.clubs);
    game.progressIndex=FITTING_GROUND_PROGRESS_INDEX[division]??4;
    const table=game.leagues.find(league=>league.division===division)!.table;
    const ranked=sortedTable(table),ownRow=ranked.find(row=>row.clubId===own.id)!;
    const fifthPlace=[...ranked.filter(row=>row.clubId!==own.id)];
    fifthPlace.splice(4,0,ownRow);
    fifthPlace.forEach((row,index)=>{row.pts=(fifthPlace.length-index)*3;});
    game.facilities=['academy'];
    game.academy=createAcademyState(2);
    const rng=gameRandom(game);
    for(let i=0;i<8;i++) {
      const player=createPlayer(rng,game.nextId++,'MID',true);
      player.age=17;
      game.academy.players.push({...player,academyGraduate:true,scouted:false,
        potentialRange:potentialRangeFor(player.potential,12,rng)});
    }
    game.objectives=assignSeasonObjectives(game);
    game.objectives.side.progress=game.objectives.side.target;
    game.objectives.side.completed=true;
  };
  const withObjectiveRewards=(game:ReturnType<typeof createGame>,position:number)=>{
    const review=settleSeasonObjectives(game,position);
    return {main:review.mainCashReward,side:review.sideCashReward};
  };
  const divisions=DIVISIONS.map((division,d)=>{
    const values:number[]=[],baseValues:number[]=[],mainRewards:number[]=[],sideRewards:number[]=[];
    const operatingNets:number[]=[],wageShares:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);prepareDivision(game,d);
      const operatingNet=7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net);
      operatingNets.push(operatingNet);
      wageShares.push(projectedClubSeasonEconomics(game,ownClub(game)).wageShare);
      const baseNet=operatingNet+prizeMoney(d,5);
      const reward=withObjectiveRewards(game,5);
      mainRewards.push(reward.main);sideRewards.push(reward.side);
      baseValues.push(baseNet);
      values.push(baseNet+reward.main+reward.side);
    }
    return {division:division.name,seeds,position:5,mean:values.reduce((s,n)=>s+n,0)/seeds,
      min:Math.min(...values),max:Math.max(...values),baseMean:baseValues.reduce((s,n)=>s+n,0)/seeds,
      baseMin:Math.min(...baseValues),baseMax:Math.max(...baseValues),meanMainObjectiveReward:mainRewards.reduce((s,n)=>s+n,0)/seeds,
      meanSideObjectiveReward:sideRewards.reduce((s,n)=>s+n,0)/seeds,
      meanOperatingNet:operatingNets.reduce((sum,n)=>sum+n,0)/seeds,
      minOperatingNet:Math.min(...operatingNets),maxOperatingNet:Math.max(...operatingNets),
      operatingBreakEven:operatingNets.every(n=>Math.abs(n)<=10_000),
      meanWageShare:wageShares.reduce((sum,n)=>sum+n,0)/seeds,
      minWageShare:Math.min(...wageShares),maxWageShare:Math.max(...wageShares),
      wageShareWithinTarget:wageShares.every(share=>share>=.55&&share<=.70),
      baseWithinTenThousand:operatingNets.every(n=>Math.abs(n)<=10_000)};
  });
  const promoted=Array.from({length:DIVISIONS.length-1},(_,fromDivision)=>{
    const toDivision=fromDivision+1,values:number[]=[],baseValues:number[]=[],mainRewards:number[]=[],sideRewards:number[]=[];
    const operatingNets:number[]=[],wageShares:number[]=[];
    for(let seed=1;seed<=seeds;seed++) {
      const game=createGame(seed);prepareDivision(game,toDivision);
      const operatingNet=7*(matchdayBudget(game,true).net+matchdayBudget(game,false).net);
      operatingNets.push(operatingNet);
      wageShares.push(projectedClubSeasonEconomics(game,ownClub(game)).wageShare);
      const baseNet=operatingNet+prizeMoney(toDivision,5)+promotionBonus(toDivision);
      const reward=withObjectiveRewards(game,5);
      mainRewards.push(reward.main);sideRewards.push(reward.side);
      baseValues.push(baseNet);
      values.push(baseNet+reward.main+reward.side);
    }
    return {from:DIVISIONS[fromDivision]!.name,to:DIVISIONS[toDivision]!.name,seeds,position:5,
      mean:values.reduce((s,n)=>s+n,0)/seeds,min:Math.min(...values),max:Math.max(...values),
      baseMean:baseValues.reduce((s,n)=>s+n,0)/seeds,baseMin:Math.min(...baseValues),baseMax:Math.max(...baseValues),
      meanMainObjectiveReward:mainRewards.reduce((s,n)=>s+n,0)/seeds,meanSideObjectiveReward:sideRewards.reduce((s,n)=>s+n,0)/seeds,
      meanOperatingNet:operatingNets.reduce((sum,n)=>sum+n,0)/seeds,
      operatingBreakEven:operatingNets.every(n=>Math.abs(n)<=10_000),
      meanWageShare:wageShares.reduce((sum,n)=>sum+n,0)/seeds,
      wageShareWithinTarget:wageShares.every(share=>share>=.55&&share<=.70),
      firstSeasonNeverNegative:baseValues.every(n=>n>=0)};
  });
  return {incomeMatchesWageMultiplier:DIVISIONS.every(item=>item.incomeMultiplier===item.multiplier),
    position5Midtable:divisions,promotedPosition5:promoted};
}

export function runRelegatedNationalLeagueSolvencyCheck(seed=20261235,seasons=10) {
  const game=createGame(seed);
  const seasonEndCash:number[]=[];
  for(let season=1;season<=seasons;season++) {
    for(let round=0;round<14;round++)playRound(game,round===13);
    setScenarioPosition(game,season===1?8:4);
    const divisionPlayers=game.clubs.filter(club=>club.division===game.division).flatMap(club=>club.squad);
    const divisionAverage=divisionPlayers.reduce((sum,player)=>sum+player.overall,0)/divisionPlayers.length;
    for(const player of ownClub(game).squad) {
      if(player.contract.endSeason>game.season||player.overall<divisionAverage)continue;
      player.contract=createPlayerContract(player,game.season+1,game.division,
        renewalDemand(player,game.division));
    }
    rolloverSeason(game);
    seasonEndCash.push(game.cash);
  }
  return {
    seed,seasons,definition:'First season finishes last in Division Two; subsequent seasons finish mid-table in the National League; renew expiring players at asked terms when their OVR is at or above the division average.',
    relegatedToNationalLeague:game.summaries[0]?.division===1&&game.summaries[0]?.outcome==='Relegated',
    division:DIVISIONS[game.division]!.name,startingCash:80000,endingCash:game.cash,
    cashChange:game.cash-80000,minSeasonEndCash:Math.min(...seasonEndCash),seasonEndCash,
    solventAtEverySeasonEnd:seasonEndCash.every(cash=>cash>=0),
  };
}

export function runAcademyDevelopment(
  seeds=[20261230,20261231,20261232],
  seasons=10,
  scenario:'A'|'B'='A',
) {
  const level=scenario==='A'?2:4;
  const facilities=['academy','scouting','trainingPitch',...(scenario==='B'?['indoorTraining']:[])];
  const rows=seeds.map(seed=>{
    const game=createGame(seed);
    game.facilities=[...facilities];
    game.academy=createAcademyState(level);
    const sameDivision=game.clubs.filter(club=>club.division===game.division);
    const divisionAverage=sameDivision.flatMap(club=>club.squad)
      .reduce((sum,player)=>sum+player.overall,0)/sameDivision.reduce((sum,club)=>sum+club.squad.length,0);
    const rng=gameRandom(game);
    const cohort=new Map<number,{
      player:AcademyPlayer;
      promoted:boolean;
      released:boolean;
      reachedDivisionAverage:boolean;
      reached70:boolean;
      measuredAt21:boolean;
    }>();
    const promotedPlayers:AcademyPlayer[]=[];
    const loanTypes:Record<LoanPlayingTime,number>={High:0,Regular:0,Medium:0,Low:0};
    const acceptedLoanTypes:Record<LoanPlayingTime,number>={High:0,Regular:0,Medium:0,Low:0};
    let signed=0,scouted=0,paidScoutSpend=0,promoted=0,released=0,cycle=0;
    const training=Number(facilities.includes('trainingPitch'))+Number(facilities.includes('indoorTraining'));
    while(cycle<seasons||game.academy.players.length>0||promotedPlayers.some(player=>player.age<21)) {
      if(cycle>seasons+8)throw new Error(`Academy cohort did not mature within the follow-up window for seed ${seed}.`);
      // At the new season boundary, resolve every age-19 player before filling intake places.
      for(const player of [...game.academy.players].filter(item=>item.age>=19)) {
        const record=cohort.get(player.id);
        if(!record)throw new Error(`Academy player ${player.id} has no cohort record.`);
        releaseAcademyPlayer(game,player.id);
        const potentialMidpoint=(player.potentialRange.min+player.potentialRange.max)/2;
        if(player.overall>=divisionAverage-6||potentialMidpoint>=70) {
          record.promoted=true;
          record.reachedDivisionAverage=player.overall>=divisionAverage;
          record.reached70=player.overall>=70;
          promotedPlayers.push(player);
          promoted++;
        } else {
          record.released=true;
          record.reachedDivisionAverage=player.overall>=divisionAverage;
          record.reached70=player.overall>=70;
          released++;
        }
      }

      if(cycle<seasons) {
        generateAcademyIntake(game,rng);
        const topVisible=[...game.academy.candidates]
          .sort((a,b)=>b.potentialRange.max-a.potentialRange.max||b.overall-a.overall||b.potentialRange.min-a.potentialRange.min)
          .slice(0,2);
        for(const candidate of topVisible) {
          paidScoutSpend+=scoutAcademyCandidate(game,candidate.id);
          scouted++;
        }
        const freeSpaces=Math.max(0,academyCapacity(level)-game.academy.players.length);
        const slots=Math.min(academySigningSlots(level),freeSpaces);
        const selected=[...game.academy.candidates]
          .sort((a,b)=>b.potentialRange.max-a.potentialRange.max||b.overall-a.overall||b.potentialRange.min-a.potentialRange.min)
          .slice(0,slots);
        for(const candidate of selected) {
          const player=signAcademyCandidate(game,candidate.id);
          cohort.set(player.id,{
            player,promoted:false,released:false,reachedDivisionAverage:false,
            reached70:false,measuredAt21:false,
          });
          signed++;
        }
        releaseAllAcademyCandidates(game);
      }

      // Offer the real generated club choices and accept the best playing-time option.
      for(const player of [...game.academy.players].filter(item=>item.age>=17&&!item.onLoan)) {
        createLoanOffers(game,player.id,'academy');
        const set=game.academy.offers.find(item=>item.playerId===player.id)!;
        for(const offer of set.offers)loanTypes[offer.playingTime]++;
        const rank:Record<LoanPlayingTime,number>={High:4,Regular:3,Medium:2,Low:1};
        const best=[...set.offers].sort((a,b)=>rank[b.playingTime]-rank[a.playingTime])[0]!;
        acceptedLoanTypes[best.playingTime]++;
        acceptLoanOffer(game,player.id,best.clubId);
      }

      rolloverAcademy(game,rng);
      for(const player of promotedPlayers) {
        agePlayer(player,rng,training,'normal');
        const record=cohort.get(player.id)!;
        if(player.age===21&&!record.measuredAt21) {
          record.measuredAt21=true;
          record.reachedDivisionAverage ||= player.overall>=divisionAverage;
          record.reached70 ||= player.overall>=70;
        }
      }
      cycle++;
    }
    const records=[...cohort.values()];
    return {
      seed,seasons,level,divisionAverage:+divisionAverage.toFixed(2),signed,
      reachedDivisionAverage:records.filter(record=>record.reachedDivisionAverage).length,
      reached70:records.filter(record=>record.reached70).length,
      promotedAt19:promoted,releasedAt19:released,scouted,paidScoutSpend,
      loanOffers:loanTypes,acceptedLoans:acceptedLoanTypes,
    };
  });
  const sumLoanTypes=(key:'loanOffers'|'acceptedLoans')=>({
    High:rows.reduce((sum,row)=>sum+row[key].High,0),
    Regular:rows.reduce((sum,row)=>sum+row[key].Regular,0),
    Medium:rows.reduce((sum,row)=>sum+row[key].Medium,0),
    Low:rows.reduce((sum,row)=>sum+row[key].Low,0),
  });
  return {
    scenario, seeds,seasons,level,facilities,
    selection:'Scout the top 2 by visible potential range each intake; sign up to level slots and available Academy capacity.',
    progression:'At age 19, promote players with current overall >= division average - 6 or potential range midpoint >= 70 and release the rest; promoted players continue with normal first-team aging through age 21.',
    loans:'Generate two league offers and one non-league offer per eligible Academy player; accept the best playing-time grade.',
    setupCosts:'Facilities and Academy upgrades assumed already built; paid scouting fees are charged. Fixtures and wages are not simulated.',
    rows,totalSigned:rows.reduce((sum,row)=>sum+row.signed,0),
    totalReachedDivisionAverage:rows.reduce((sum,row)=>sum+row.reachedDivisionAverage,0),
    totalReached70:rows.reduce((sum,row)=>sum+row.reached70,0),
    totalPromotedAt19:rows.reduce((sum,row)=>sum+row.promotedAt19,0),
    totalReleasedAt19:rows.reduce((sum,row)=>sum+row.releasedAt19,0),
    totalScouted:rows.reduce((sum,row)=>sum+row.scouted,0),
    totalPaidScoutSpend:rows.reduce((sum,row)=>sum+row.paidScoutSpend,0),
    loanOffers:sumLoanTypes('loanOffers'),acceptedLoans:sumLoanTypes('acceptedLoans'),
  };
}
