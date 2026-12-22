import type { Club, GameState } from './types';
import { DIVISIONS, prizeMoney } from './league';
import {
  AI_GROUND_CAPACITY_BY_DIVISION, AVERAGE_TICKET_PRICE, clubCrowdDemand,
  desiredAttendance,
} from './progression';

const TARGET_ANNUAL_OPERATING_SURPLUS=7000;
const MID_TABLE_CROWD_FACTOR=.975;
const VARIABLE_GATE_OPERATING_COST_SHARE=.9;
const AI_MAX_WAGE_SHARE=.6;

export function matchdayOperatingCost(
  game:GameState,club:Club,capacity:number,weeklyWages:number,home:boolean,actualTickets:number,
):number {
  const demand=desiredAttendance(50,club.division,MID_TABLE_CROWD_FACTOR);
  const multiplier=DIVISIONS[club.division]!.incomeMultiplier;
  const homeTicketIncome=Math.round(Math.min(demand,capacity)*AVERAGE_TICKET_PRICE*multiplier);
  const awayTicketIncome=Math.round(demand*.15*AVERAGE_TICKET_PRICE*multiplier);
  const homeIncome=homeTicketIncome
    +(1400+50*15)*multiplier;
  const awayIncome=awayTicketIncome
    +(1400+50*15)*multiplier;
  const referenceAnnualIncome=7*(homeIncome+awayIncome);
  const referenceAnnualWages=weeklyWages*14;
  const targetNetAfterPrize=TARGET_ANNUAL_OPERATING_SURPLUS-prizeMoney(club.division,5);
  const baseline=Math.max(0,Math.round((referenceAnnualIncome-referenceAnnualWages-targetNetAfterPrize)/14));
  const referenceTickets=home?homeTicketIncome:awayTicketIncome;
  const variableCost=Math.round(Math.max(0,actualTickets-referenceTickets)*VARIABLE_GATE_OPERATING_COST_SHARE);
  return baseline+variableCost;
}

/** A division-sized ground gives each AI club the same crowd model as the player. */
export function projectedAiClubSeasonEconomics(game:GameState,club:Club) {
  const capacity=AI_GROUND_CAPACITY_BY_DIVISION[club.division]??3000;
  const demand=clubCrowdDemand(game,club,false);
  const attendance=Math.min(demand,capacity);
  const multiplier=DIVISIONS[club.division]!.incomeMultiplier;
  const homeTickets=Math.round(attendance*AVERAGE_TICKET_PRICE*multiplier);
  const awayTickets=Math.round(demand*.15*AVERAGE_TICKET_PRICE*multiplier);
  const sponsorship=Math.round((1400+club.fanInterest*15)*multiplier);
  const annualIncome=7*(homeTickets+awayTickets)+14*sponsorship;
  const weeklyWages=club.squad.filter(player=>!player.onLoan)
    .reduce((sum,player)=>sum+player.contract.weeklyWage,0);
  const annualWages=14*weeklyWages;
  const operatingCosts=Math.min(Math.round(annualIncome*.25),
    Math.max(0,annualIncome-annualWages-TARGET_ANNUAL_OPERATING_SURPLUS));
  const operatingNet=annualIncome-annualWages-operatingCosts;
  return {
    division:club.division,homeAttendance:attendance,homeCapacity:capacity,
    fullness:capacity?attendance/capacity:0,annualIncome,annualWages,operatingCosts,
    operatingNet,
    wageShare:annualIncome?annualWages/annualIncome:0,
    transferBudget:Math.min(Math.round(annualIncome*.1),Math.round(annualWages*.25)),
  };
}

export function aiWagesFitCrowdBudget(game:GameState,club:Club,nextWeeklyWage:number,replacedWeeklyWage=0):boolean {
  const projected=projectedAiClubSeasonEconomics(game,club);
  const nextAnnualWages=projected.annualWages+(nextWeeklyWage-replacedWeeklyWage)*14;
  return nextAnnualWages<=projected.annualWages||nextAnnualWages<=projected.annualIncome*AI_MAX_WAGE_SHARE;
}
