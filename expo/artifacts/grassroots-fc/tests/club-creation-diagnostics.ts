import { runAutoManagerDebug } from '../game/debug';
import { STARTING_SQUADS, defaultClubSetup } from '../game/clubCreation';
import { STARTING_CASH } from '../game/finances';
import { DIVISIONS } from '../game/league';

const seasons=10,seed=20261202;
console.info('CLUB_CREATION_AUTO_MANAGER_10_SEASONS');
console.info('Squad | Season | Division | Position | Renewals | Age | Cash | Change | Income | Wages | Operating net');
for(const [profileIndex,startingSquad] of STARTING_SQUADS.entries()) {
  const report=runAutoManagerDebug(seasons,seed+profileIndex,defaultClubSetup(startingSquad));
  for(const [index,row] of report.rows.entries()) {
    console.info([
      startingSquad,row.season,DIVISIONS[row.division]!.name,row.position,
      report.renewalsBySeason[index],row.averageAge.toFixed(2),`£${row.cash.toLocaleString('en-GB')}`,
      `£${(row.cash-STARTING_CASH).toLocaleString('en-GB')}`,`£${row.totalIncome.toLocaleString('en-GB')}`,
      `£${row.totalWages.toLocaleString('en-GB')}`,`£${row.operatingNet.toLocaleString('en-GB')}`,
    ].join(' | '));
  }
  const cashValues=report.rows.map(row=>row.cash);
  const ageValues=report.rows.map(row=>row.averageAge);
  console.info(`${startingSquad} summary: change=£${((cashValues.at(-1)??STARTING_CASH)-STARTING_CASH).toLocaleString('en-GB')}, `
    +`minimum cash=£${Math.min(...cashValues).toLocaleString('en-GB')}, `
    +`age range=${Math.min(...ageValues).toFixed(2)}–${Math.max(...ageValues).toFixed(2)}, `
    +`renewals=${report.renewals}`);
}
