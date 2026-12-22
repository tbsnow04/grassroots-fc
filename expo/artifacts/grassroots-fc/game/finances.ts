import type { GameState } from './types';
import { DIVISIONS, divisionState, sortedTable, prizeMoney, promotionBonus } from './league';
import {
  accessCapacity, AI_GROUND_CAPACITY_BY_DIVISION, AVERAGE_TICKET_PRICE, clubCrowdDemand,
  hasFacility, ownsShop, stadiumCapacity,
} from './progression';
import { academyWages } from './academy';
import { matchdayOperatingCost, projectedAiClubSeasonEconomics } from './aiEconomy';
export const STARTING_CASH=80000;
export function matchdayBudgetForClub(
  game:GameState,club:GameState['clubs'][number],home:boolean,
  capacity=club.id===game.ownClubId?stadiumCapacity(game):AI_GROUND_CAPACITY_BY_DIVISION[club.division]??3000,
) {
  const ownClub=club.id===game.ownClubId;
  const multiplier=DIVISIONS[club.division]!.incomeMultiplier;
  const offices=ownClub&&hasFacility(game,'clubOffices');
  const demand=clubCrowdDemand(game,club);
  const access=ownClub?accessCapacity(game):capacity;
  const attendance=Math.min(demand,capacity,access);
  const tickets=Math.round((home?attendance:demand*.15)*AVERAGE_TICKET_PRICE*multiplier*(offices?1.09:1));
  const sponsorship=Math.round((1400+club.fanInterest*15)*multiplier*(offices?1.15:1));
  const shopLevel=ownClub?game.shopLevel:0;
  const shopIncome=[0,2400,4800,7200][Math.max(0,Math.min(3,shopLevel))]??0;
  const store=ownClub&&ownsShop(game)
    ?Math.round(Math.max(shopIncome,game.facilities.includes('megastore')?2400:0)*multiplier):0;
  // Contract wages already include the division adjustment applied when deals
  // are created; loaned players' wages are paid by their destination club.
  const wages=club.squad.filter(player=>!player.onLoan)
    .reduce((sum,player)=>sum+player.contract.weeklyWage,0)+(ownClub?academyWages(game):0);
  const income=tickets+sponsorship+store;
  const operatingCosts=matchdayOperatingCost(game,club,capacity,wages,home,tickets);
  return {attendance:home?attendance:Math.round(demand*.15),capacity,demand,tickets,sponsorship,store,
    wages,income,operatingCosts,net:income-wages-operatingCosts};
}
export function projectedClubSeasonEconomics(game:GameState,club:GameState['clubs'][number]) {
  if(club.id!==game.ownClubId)return projectedAiClubSeasonEconomics(game,club);
  const capacity=club.id===game.ownClubId
    ?stadiumCapacity(game):AI_GROUND_CAPACITY_BY_DIVISION[club.division]??3000;
  const home=matchdayBudgetForClub(game,club,true,capacity);
  const away=matchdayBudgetForClub(game,club,false,capacity);
  const annualIncome=7*(home.income+away.income);
  const annualWages=14*home.wages;
  const operatingCosts=7*(home.operatingCosts+away.operatingCosts);
  return {
    division:club.division,homeAttendance:home.attendance,homeCapacity:capacity,
    fullness:capacity?home.attendance/capacity:0,annualIncome,annualWages,operatingCosts,
    operatingNet:annualIncome-annualWages-operatingCosts,
    wageShare:annualIncome>0?annualWages/annualIncome:0,
    transferBudget:Math.max(0,Math.round((annualIncome-annualWages)*.2)),
  };
}
export function matchdayBudget(game:GameState,home:boolean) {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!;
  return matchdayBudgetForClub(game,club,home,stadiumCapacity(game));
}
export function applyFinances(game:GameState,home:boolean):void {
  const budget=matchdayBudget(game,home);
  game.cash+=budget.net; game.totals.operatingNet+=budget.net;
  game.totals.totalIncome+=budget.tickets+budget.sponsorship+budget.store;
  game.totals.totalWages+=budget.wages;
  game.totals.totalOperatingCosts+=budget.operatingCosts;
  for(const [description,amount] of [
    [home?'Home ticket receipts':'Away allocation',budget.tickets],
    ['Sponsorship & commercial',budget.sponsorship],['Club Store',budget.store],['Matchday wages',-budget.wages],
    ['Venue operating costs',-budget.operatingCosts],
  ] as [string,number][]) {
    if(amount) game.ledger.push({season:game.season,round:game.round+1,description,amount});
  }
}
/** Current cash + remaining matchdays + a position-based prize estimate. */
export function projectedSeasonEndBalance(game:GameState):number {
  const club=game.clubs.find(c=>c.id===game.ownClubId)!,league=divisionState(game);
  let remaining=0;
  for(const round of league.schedule.slice(game.round)) for(const f of round) {
    if(f.homeId===club.id)remaining+=matchdayBudget(game,true).net;
    else if(f.awayId===club.id)remaining+=matchdayBudget(game,false).net;
  }
  const rank=game.round===0?5:Math.max(1,sortedTable(league.table).findIndex(r=>r.clubId===club.id)+1);
  return game.cash+remaining+prizeMoney(game.division,rank)+
    (rank<=2?promotionBonus(game.division+1):0);
}
