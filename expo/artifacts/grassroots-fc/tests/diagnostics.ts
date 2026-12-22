import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runAutoManagerDebug, runDebug, runMismatch } from '../game/debug';
import { DIVISIONS } from '../game/league';
import {
  runTacticsMatrix, runStadium, runDivisionHealth, runFinanceCheck, runObjectiveCalibration,
  runAcademyDevelopment, runPotentialRangeValidation, runStadiumFinanceBenchmark,
  runRelegatedNationalLeagueSolvencyCheck,
} from '../game/benchmarks';
const report=runDebug(10,20261202),autoManager=runAutoManagerDebug(10,20261202),mismatch=runMismatch(5000,500015);
const nationalLeagueSolvency=runRelegatedNationalLeagueSolvencyCheck(20261235,10);
const potentialRange=runPotentialRangeValidation(5000,20261240);
const stadiumFinance=runStadiumFinanceBenchmark([20261241,20261242,20261243],20);
console.info('UNMANAGED_NO_ACTION_10_SEASONS');
console.info(`seed=${report.seed} seasons=${report.seasons} clubs=32 divisions=4 matches=${report.games} goals=${report.goals}`);
console.info(`goals_per_match=${report.goalsPerMatch.toFixed(6)} home=${report.homeWinPct.toFixed(4)}% draw=${report.drawPct.toFixed(4)}% away=${report.awayWinPct.toFixed(4)}%`);
console.info('Season | Division | Pos | Age | Cash | Income | Wages | Venue costs | Debt warning | Forced sale | Games NL/D2/D1/Premier | Top 3 AI by final position (squad OVR)');
for(const r of report.rows) console.info([
  r.season,DIVISIONS[r.division]!.name,r.position,r.averageAge.toFixed(2),r.cash,r.totalIncome,r.totalWages,
  r.totalOperatingCosts,r.debtWarning?'YES':'no',r.forcedSale??'none',
  r.divisionStats.map(d=>d.games).join('/'),r.topAiClubs.map(c=>`${c.name} [${c.clubId}] ${c.overall.toFixed(2)}`).join('; '),
].join(' | '));
console.info(`AUTO_MANAGER_10_SEASONS seed=${autoManager.seed} renewals=${autoManager.renewals}`);
console.info('Season | Division | Pos | Renewals | Age | Cash | Income | Wages | Venue costs | Operating net');
for(const [index,r] of autoManager.rows.entries())console.info([
  r.season,DIVISIONS[r.division]!.name,r.position,autoManager.renewalsBySeason[index],r.averageAge.toFixed(2),r.cash,
  r.totalIncome,r.totalWages,r.totalOperatingCosts,r.operatingNet,
].join(' | '));
console.info('ORIGINAL_SEVEN_AI_PERSISTENCE: club-id name | S1..S10 squad OVR (division)');
for(let i=1;i<=7;i++) {
  const id=`club-${i}`,first=report.rows[0]!.aiClubs.find(c=>c.clubId===id)!;
  console.info(`${id} ${first.name} | ${report.rows.map(r=>{const c=r.aiClubs.find(c=>c.clubId===id)!;return `${c.overall.toFixed(2)} (${DIVISIONS[c.division]!.name})`;}).join(' | ')}`);
}
console.info('MISMATCH_5000');
console.info(JSON.stringify(mismatch,null,2));
console.info('POTENTIAL_RANGE_VALIDATION_5000_REAL_CANDIDATES');
console.info(JSON.stringify(potentialRange,null,2));
console.info('STADIUM_FINANCE_BENCHMARK_3_SEEDS_20_SEASONS');
console.info(stadiumFinance.definition);
console.info('Ground chapter | Fixed price | Capacity');
for(const row of stadiumFinance.stageCosts)console.info([
  row.index+1,row.label,`£${row.cost.toLocaleString('en-GB')}`,
  `${(row.capacity??0).toLocaleString('en-GB')} places`,
].join(' | '));
console.info('Division | Operating net | Prizes + rewards | Total cash movement');
for(const row of stadiumFinance.divisions)console.info([
  row.division,Math.round(row.meanOperatingNet),Math.round(row.meanPrizesAndRewards),
  Math.round(row.meanTotalCashMovement),
].join(' | '));
console.info('CROWD_AND_AI_ECONOMICS: 3 seeds × 8 clubs per division; projected season income/wages use current squad and ground');
console.info('Division | Target/mean demand | Mean attendance/capacity | Fullness | Annual income | Annual wages | Venue costs | Operating net | Wage share | Transfer budget');
for(const row of stadiumFinance.crowdEconomics)console.info([
  row.division,`${row.targetDemand}/${Math.round(row.meanDemand)}`,
  `${Math.round(row.meanAttendance)}/${Math.round(row.meanCapacity)}`,
  `${(row.meanFullness*100).toFixed(1)}%`,Math.round(row.meanAnnualIncome),
  Math.round(row.meanAnnualWages),Math.round(row.meanOperatingCosts),Math.round(row.meanOperatingNet),
  `${(row.meanWageShare*100).toFixed(1)}%`,Math.round(row.meanTransferBudget),
].join(' | '));
for(const [label,careers] of [['UNMANAGED',stadiumFinance.unmanaged],['AUTO_MANAGER',stadiumFinance.autoManager]] as const) {
  console.info(`${label} 20-SEASON CAREERS`);
  for(const career of careers) {
    console.info(`Seed ${career.seed} · minimum cash £${career.minimumCash.toLocaleString('en-GB')} · unresolved debt ${career.unrecoverableDebt?'YES':'no'} · forced sales ${career.forcedSales} · Town Ground S${career.townGroundSeason??'not reached'} · Grand Ground S${career.grandGroundSeason??'not reached'} · top-two entry S${career.topTwoEntrySeason??'not reached'} · Fortress S${career.fortressSeason??'not reached'} · seasons to Fortress ${career.seasonsFromTopTwoToFortress??'not reached'} · Fortress in 8–10-season target ${career.fortressInTargetWindow?'YES':'NO'} · Cathedral S${career.cathedralSeason??'not reached'}`);
    console.info('Season | Division | Place | Operating net | Prizes + rewards | Total cash movement | Ground | Loan balance');
    for(const row of career.seasons)console.info([
      row.season,row.division,row.position,`£${row.operatingNet.toLocaleString('en-GB')}`,
      `£${row.prizesAndRewards.toLocaleString('en-GB')}`,`£${row.totalCashMovement.toLocaleString('en-GB')}`,
      row.groundStage,`£${row.loanBalance.toLocaleString('en-GB')}`,
    ].join(' | '));
  }
}
const tactics=runTacticsMatrix(4000),stadium=runStadium(),health=runDivisionHealth(),finance=runFinanceCheck();
console.info(`TACTIC_MATRIX seed=${tactics.seed} games=${tactics.gamesPerCombination} per combination (2,000 home + 2,000 away)`);
console.info(`Opponent: ${tactics.opponent}`);
console.info('Formation | Style | Balanced PPG | Strong DEF PPG | Strong MID PPG | Strong FWD PPG | Fast PPG');
for(const formation of ['4-4-2','4-3-3','5-3-2'] as const)for(const style of ['Possession','Counter-attack','High press'] as const) {
  console.info([formation,style,...(['balanced','strong DEF','strong MID','strong FWD','fast'] as const).map(squad=>
    tactics.rows.find(r=>r.squad===squad&&r.formation===formation&&r.style===style)!.pointsPerGame.toFixed(3))].join(' | '));
}
console.info('Balanced-squad goals per match (F/A), from the same 4,000-game trials');
console.info('Formation | Style | Goals for | Goals against | Shots for | Shots against');
for(const formation of ['4-4-2','4-3-3','5-3-2'] as const)for(const style of ['Possession','Counter-attack','High press'] as const) {
  const row=tactics.rows.find(r=>r.squad==='balanced'&&r.formation===formation&&r.style===style)!;
  console.info(`${formation} | ${style} | ${row.avgFor.toFixed(3)} | ${row.avgAgainst.toFixed(3)} | ${row.avgShotsFor.toFixed(3)} | ${row.avgShotsAgainst.toFixed(3)}`);
}
console.info('STADIUM_20000_EACH');
console.info(JSON.stringify(stadium,null,2));
console.info(`DIVISION_HEALTH_20 seed=${health.seed} signings=${health.signings} retiree_vacancies=${health.vacancies}`);
console.info('Season | NL AI | D2 AI | D1 AI | Premier AI | NL all 8 | D2 all 8 | D1 all 8 | Premier all 8');
for(const r of health.rows)console.info([r.season,...r.divisions.map(d=>d.overall.toFixed(4)),...r.divisions.map(d=>d.allClubOverall.toFixed(4))].join(' | '));
console.info('FINANCE_CHECK_100_SEEDS');
console.info('Mid-table position 5 annual net and newly promoted position 5 first-season net including bonus.');
console.info(JSON.stringify(finance,null,2));
console.info('RELEGATED_NATIONAL_LEAGUE_SOLVENCY_10_SEASONS');
console.info(JSON.stringify(nationalLeagueSolvency,null,2));
const objectiveCalibration=runObjectiveCalibration([20261221,20261222,20261223],20);
console.info('OBJECTIVE_CALIBRATION_3_SEEDS_20_SEASONS');
console.info(JSON.stringify(objectiveCalibration,null,2));
const academyTypical=runAcademyDevelopment([20261230,20261231,20261232],10,'A');
const academyCommitted=runAcademyDevelopment([20261230,20261231,20261232],10,'B');
console.info('ACADEMY_DEVELOPMENT_SCENARIO_A_3_SEEDS_10_INTAKES');
console.info(JSON.stringify(academyTypical,null,2));
console.info('ACADEMY_DEVELOPMENT_SCENARIO_B_3_SEEDS_10_INTAKES');
console.info(JSON.stringify(academyCommitted,null,2));
if(process.argv.includes('--save')) {
  const dir=resolve('../../generated-artifacts/verification');mkdirSync(dir,{recursive:true});
  writeFileSync(resolve(dir,'ten-seasons-and-mismatch.json'),JSON.stringify({report,autoManager,mismatch},null,2));
  writeFileSync(resolve(dir,'engine-checks.json'),JSON.stringify({
    report,autoManager,mismatch,potentialRange,stadiumFinance,tactics,stadium,health,finance,
    nationalLeagueSolvency,objectiveCalibration,
    academyTypical,academyCommitted,
  },null,2));
}
