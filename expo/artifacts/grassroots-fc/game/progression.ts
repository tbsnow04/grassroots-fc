import type { GameState } from './types';
import { gameRandom } from './random';
import { narrowPotentialRange, potentialRangeWidth } from './players';
import type { GroundLoan } from './types';
import { DIVISIONS, sortedTable } from './league';
export interface Checkpoint { id: string; label: string; kind:'stadium'|'facility'; cost?:number; effect:string;capacity?:number }
export const PROGRESSION:Checkpoint[]=[
  {id:'stadium-rec',label:'The Rec',kind:'stadium',capacity:3000,effect:'A muddy rec with room for 3,000.'},
  {id:'stadium-town',label:'The Town Ground',kind:'stadium',cost:120000,capacity:8000,effect:'8,000 seats, a kiosk and a louder home end.'},
  {id:'stadium-grand',label:'The Grand Ground',kind:'stadium',cost:750000,capacity:18000,effect:'18,000 seats with room for the club to grow.'},
  {id:'stadium-fortress',label:'The Fortress',kind:'stadium',cost:2500000,capacity:32000,effect:'32,000 seats, hospitality boxes and a glass club shop.'},
  {id:'stadium-cathedral',label:'The Cathedral',kind:'stadium',cost:7000000,capacity:52000,effect:'52,000 seats, a megastore, indoor hall and club museum.'},
  {id:'stadium-womens-ground',label:"Women's ground",kind:'stadium',cost:4000000,capacity:52000,effect:'A separate 12,000-seat women’s ground completes the ground.'},
];
export const FACILITIES:Checkpoint[]=[
  {id:'trainingPitch',label:'Training ground',kind:'facility',cost:20000,effect:'Young-player annual growth +20%.'},
  {id:'academy',label:'Youth academy',kind:'facility',cost:35000,effect:'Immediate first intake, then annual intakes, training and promotion.'},
  {id:'medical',label:'Medical & fitness',kind:'facility',cost:30000,effect:'Injury risk falls 66%; injuries last one match.'},
  {id:'scouting',label:'Scouting & analysis',kind:'facility',cost:26000,effect:'Narrow estimated potential ranges.'},
  {id:'clubShop',label:'Club shop',kind:'facility',cost:25000,effect:'A kiosk at The Town Ground; income rises with each ground stage.'},
  {id:'clubOffices',label:'Club offices',kind:'facility',cost:28000,effect:'Tickets +9%, sponsorship +15%, fan interest builds.'},
  {id:'playerLodge',label:'Player lodge',kind:'facility',cost:180000,effect:'New signings settle faster with a smaller form dip.'},
  {id:'indoorTraining',label:'Indoor training hall',kind:'facility',cost:60000,effect:'Adds another +20% young-player growth.'},
  {id:'clubMuseum',label:'Club museum',kind:'facility',effect:'Puts the club’s history on show.'},
];
const legacyStadium=(index:number):Checkpoint=>({
  id:`stadium${index}`,label:`Legacy stadium ${index}`,kind:'stadium',capacity:3000+index*3500,
  effect:'Legacy stadium capacity.',
});
const legacyFacility=(id:string,label:string,cost:number,effect:string):Checkpoint=>({id,label,kind:'facility',cost,effect});
export const LEGACY_PROGRESSION:Checkpoint[]=[
  legacyStadium(0),legacyStadium(1),legacyStadium(2),legacyStadium(3),legacyStadium(4),legacyStadium(5),
  legacyFacility('trainingPitch','Training Pitch',20000,'Young-player annual growth +20%.'),
  legacyStadium(6),
  legacyFacility('medical','Medical & Sports Science',30000,'Injury risk falls 66%; injuries last one match.'),
  legacyStadium(7),
  legacyFacility('academy','Youth Academy',35000,'Academy intake and development.'),
  legacyStadium(8),
  legacyFacility('scouting','Scouting & Video Analysis',26000,'Narrow estimated potential ranges.'),
  legacyStadium(9),legacyStadium(10),
  legacyFacility('megastore','Club Store',25000,'£2,400 income per matchday.'),
  legacyStadium(11),
  legacyFacility('clubOffices','Club Offices',28000,'Tickets +9%, sponsorship +15%.'),
  legacyStadium(12),legacyStadium(13),legacyStadium(14),legacyStadium(15),
  legacyFacility('indoorTraining','Indoor Training Facility',60000,'Adds another +20% young-player growth.'),
  legacyStadium(16),
];
export const STADIUM_COSTS=[0,120000,750000,2500000,7000000,4000000] as const;
const STAGE_REQUIREMENTS:Record<number,string[]>={1:['academy','clubShop'],2:['medical','clubOffices','scouting'],3:['playerLodge']};
export const stageRequirements=(stageIndex:number)=>STAGE_REQUIREMENTS[stageIndex]??[];
export const hasFacility=(game:GameState,id:string) => game.facilities.includes(id);
export const ownsShop=(game:GameState)=>hasFacility(game,'clubShop')||hasFacility(game,'megastore');
export const hasBuiltStage=(game:GameState,stageIndex:number)=>game.progressIndex>=stageIndex;
export const stadiumTier=(game:GameState) => Math.max(0,Math.min(4,game.progressIndex));
function stageCapacity(index:number):number{return PROGRESSION[Math.max(0,Math.min(4,index))]!.capacity!;}
function isGroundOpeningPending(game:GameState):boolean {
  return game.groundOpeningSeason!==null&&game.season<=game.groundOpeningSeason&&!game.groundOpened;
}
export const stadiumCapacity=(game:GameState) => {
  const index=isGroundOpeningPending(game)?game.progressIndex-1:game.progressIndex;
  return Math.max(stageCapacity(index),game.legacyCapacityFloor??0);
};
export const womenGroundCapacity=(game:GameState)=>game.progressIndex>=5?12000:0;
export const accessCapacity=(game:GameState) => {
  return Math.max(stadiumCapacity(game),game.legacyAccessCapacityFloor??0);
};
export const DIVISION_CROWD_BASELINES=[3000,6000,15000,35000] as const;
export const AI_GROUND_CAPACITY_BY_DIVISION=[3000,8000,18000,35000] as const;
export const NEW_GROUND_CROWD_BOOST=1.2;
export const AVERAGE_TICKET_PRICE=12;
export function desiredAttendance(fans:number,division=1,successMultiplier=1):number {
  const baseline=DIVISION_CROWD_BASELINES[Math.max(0,Math.min(3,division))]!;
  const interestMultiplier=.5+Math.max(0,Math.min(100,fans))/100;
  return Math.round(baseline*interestMultiplier*successMultiplier);
}
export function clubCrowdDemand(game:GameState,club=game.clubs.find(item=>item.id===game.ownClubId)!,
  includeOpeningBoost=true):number {
  const league=game.leagues.find(item=>item.division===club.division);
  const table=league?.table??[];
  const ordered=table.length?sortedTable(table):[];
  const standing=ordered.findIndex(row=>row.clubId===club.id);
  const position=standing<0?(table.length+1)/2:standing+1;
  const midpoint=(table.length+1)/2;
  const successMultiplier=1+(midpoint-position)*.05;
  const openingBoost=includeOpeningBoost&&club.id===game.ownClubId
    &&game.groundOpeningSeason===game.season?NEW_GROUND_CROWD_BOOST:1;
  return desiredAttendance(club.fanInterest,club.division,successMultiplier*openingBoost);
}
export function projectedGroundIncome(game:GameState,stageIndex:number):number {
  const club=game.clubs.find(item=>item.id===game.ownClubId)!;
  const nextCapacity=stageIndex>=0&&stageIndex<5
    ?Math.max(stageCapacity(stageIndex),game.legacyCapacityFloor??0)
    :stadiumCapacity(game);
  const demand=clubCrowdDemand(game,club,false)*NEW_GROUND_CROWD_BOOST;
  const homeAttendance=Math.min(demand,nextCapacity);
  const multiplier=DIVISIONS[club.division]!.incomeMultiplier;
  const offices=hasFacility(game,'clubOffices');
  const projectedShopLevel=Math.max(game.shopLevel,stageIndex>=4?3:stageIndex>=3?2:stageIndex>=1?1:0);
  const shopIncome=[0,2400,4800,7200][Math.min(3,projectedShopLevel)]??0;
  const shop=ownsShop(game)?shopIncome*multiplier:0;
  const sponsorship=(1400+club.fanInterest*15)*multiplier*(offices?1.15:1);
  const homeTickets=homeAttendance*AVERAGE_TICKET_PRICE*multiplier*(offices?1.09:1);
  const awayTickets=demand*.15*AVERAGE_TICKET_PRICE*multiplier*(offices?1.09:1);
  return Math.round(7*(homeTickets+awayTickets+2*sponsorship+2*shop));
}
/** fill is occupied/capacity. Returns the existing 0..2 ground-bonus units. */
export const stadiumHomeBonus=(fill:number,tier:number)=>(fill>=.95?1:fill>=.5?.5:0)+(tier>=3?1:0);
export function progressionCost(index:number):number {
  return STADIUM_COSTS[index]??0;
}
export function facilityCost(id:string):number {
  return FACILITIES.find(item=>item.id===id)?.cost??0;
}
export function advanceProgression(game:GameState):void {
  buildGround(game,'full');
}
export type GroundPayment='full'|'loan';
export interface LoanEligibility {
  approved:boolean;reason:string;deposit:number;principal:number;interest:number;annualPayment:number;
  annualRepayments:number;lastSeasonIncome:number;lastSeasonCashChange:number;
  projectedAnnualIncome:number;projectedLossRatio:number;
}
export function loanEligibility(game:GameState,stageIndex=game.progressIndex+1):LoanEligibility {
  const price=progressionCost(stageIndex),principal=Math.round(price/2),deposit=price-principal;
  const interest=Math.round(principal*.06),totalRepayment=principal+interest;
  const annualPayment=Math.floor(totalRepayment/5);
  const lastSeasonIncome=game.summaries.at(-1)?.totalIncome??0;
  const lastSeasonCashChange=game.lastSeasonReview?.cashChange??0;
  const projectedAnnualIncome=projectedGroundIncome(game,stageIndex);
  const projectedLossRatio=projectedAnnualIncome>0
    ?Math.max(0,-lastSeasonCashChange)/projectedAnnualIncome
    :lastSeasonCashChange<0?Number.POSITIVE_INFINITY:0;
  const annualRepayments=game.groundLoans.filter(loan=>loan.paymentsRemaining>0)
    .reduce((sum,loan)=>sum+loan.annualPayment,0)+annualPayment;
  let reason='Approved';
  if(game.cash-deposit<0)reason=`The ${moneyText(deposit)} deposit would leave the club below £0.`;
  else if(projectedLossRatio>.15)reason=`Last season’s loss was more than 15% of projected income (${Math.round(projectedLossRatio*100)}%).`;
  return {approved:reason==='Approved',reason,deposit,principal,interest,annualPayment,
    annualRepayments,lastSeasonIncome,lastSeasonCashChange,projectedAnnualIncome,projectedLossRatio};
}
function moneyText(value:number):string{return value.toLocaleString('en-GB');}
export function buildGround(game:GameState,payment:GroundPayment):void {
  if(game.cash<0) throw new Error('The board has frozen development spending while the club is in debt.');
  const index=game.progressIndex+1, entry=PROGRESSION[index];
  if(!entry) throw new Error('All stadium steps are complete.');
  if(!game.seasonReviewPending)throw new Error('Grounds can only be built during the summer break.');
  if(game.groundBuildSeason===game.season)throw new Error('Only one ground can be built each summer.');
  const missing=stageRequirements(index).filter(id=>!ownsFacilityOrLegacy(game,id));
  if(missing.length)throw new Error(`Build these facilities first: ${missing.map(id=>FACILITIES.find(item=>item.id===id)?.label??id).join(', ')}.`);
  const cost=progressionCost(index);
  if(payment==='full') {
    if(game.cash<cost)throw new Error('Not enough cash to pay in full.');
    game.cash-=cost;
    game.ledger.push({season:game.season,round:14,description:`Ground build · ${entry.label}`,amount:-cost});
  } else {
    const offer=loanEligibility(game,index);
    if(!offer.approved)throw new Error(offer.reason);
    game.cash-=offer.deposit;
    const totalRepayment=offer.principal+offer.interest;
    const loan={id:game.nextId++,stageIndex:index,season:game.season,principal:offer.principal,
      interest:offer.interest,totalRepayment,annualPayment:offer.annualPayment,paymentsRemaining:5,
      remainingBalance:totalRepayment,firstPaymentSeason:game.season+1};
    game.groundLoans.push(loan);
    game.ledger.push({season:game.season,round:14,description:`Ground deposit · ${entry.label}`,amount:-offer.deposit});
    game.ledger.push({season:game.season,round:14,description:`Bank loan · ${entry.label}`,amount:offer.principal});
  }
  game.progressIndex=index;
  game.groundBuildSeason=game.season;
  game.groundOpeningSeason=game.season+1;
  game.groundOpened=false;
  if(index>=1)game.shopLevel=Math.max(game.shopLevel,1);
  if(index>=3)game.shopLevel=Math.max(game.shopLevel,2);
  if(index>=4) {
    game.shopLevel=Math.max(game.shopLevel,3);
    for(const id of ['indoorTraining','clubMuseum'])if(!game.facilities.includes(id))game.facilities.push(id);
  }
}
function ownsFacilityOrLegacy(game:GameState,id:string):boolean {
  return id==='clubShop'?ownsShop(game):hasFacility(game,id);
}
export function openGroundAtHomeMatch(game:GameState,homeClubId:string):void {
  if(homeClubId===game.ownClubId&&game.groundOpeningSeason===game.season&&!game.groundOpened) {
    game.groundOpened=true;
  }
}
export function settleGroundLoanRepayments(game:GameState):number {
  let total=0;
  for(const loan of game.groundLoans) {
    if(loan.paymentsRemaining<=0||game.season<loan.firstPaymentSeason)continue;
    const payment=loan.paymentsRemaining===1?loan.remainingBalance:Math.min(loan.annualPayment,loan.remainingBalance);
    loan.remainingBalance-=payment;loan.paymentsRemaining--;
    game.cash-=payment;total+=payment;
    game.ledger.push({season:game.season,round:14,description:`Ground loan repayment · ${PROGRESSION[loan.stageIndex]!.label}`,amount:-payment});
  }
  return total;
}
export function playerLodgeRatingBoost(game:GameState,player:{joinedSeason?:number}):number {
  return hasFacility(game,'playerLodge')&&player.joinedSeason===game.season?0.3:0;
}
export function buildFacility(game:GameState,id:string):number {
  if(game.cash<0)throw new Error('The board has frozen development spending while the club is in debt.');
  const facility=FACILITIES.find(item=>item.id===id);
  if(!facility)throw new Error('That facility is not available.');
  if(id==='clubShop'?ownsShop(game):hasFacility(game,id))throw new Error(`${facility.label} has already been built.`);
  const cost=facility.cost??0;
  if(game.cash<cost)throw new Error('Not enough cash for this facility.');
  game.cash-=cost;game.facilities.push(id);
  if(id==='academy')game.academy.level=Math.max(1,game.academy.level);
  if(id==='scouting') {
    const rng=gameRandom(game);
    for(const player of [...game.academy.candidates,...game.academy.players]) {
      player.potentialRange=narrowPotentialRange(
        player.potential,player.potentialRange,potentialRangeWidth(player.age,true,player.scouted),rng,
      );
    }
  }
  game.ledger.push({season:game.season,round:game.round+1,description:`Built facility: ${facility.label}`,amount:-cost});
  return cost;
}
export function migrateLegacyDevelopment(progressIndex:number):{progressIndex:number;facilities:string[]} {
  const built=LEGACY_PROGRESSION.slice(0,Math.max(0,Math.min(LEGACY_PROGRESSION.length-1,Math.floor(progressIndex)))+1);
  const stadiumSteps=built.filter(item=>item.kind==='stadium');
  return {progressIndex:Math.max(0,stadiumSteps.length-1),facilities:built.filter(item=>item.kind==='facility').map(item=>item.id)};
}
export function migrateLegacyStage(stageIndex:number):{progressIndex:number;legacyCapacity:number;legacyAccessCapacity:number} {
  const oldIndex=Math.max(0,Math.min(16,Math.floor(stageIndex)));
  const legacyCapacity=3000+oldIndex*3500;
  const legacyAccessCapacity=oldIndex>=10?legacyCapacity:Math.round(legacyCapacity*.6);
  const capacities=[3000,8000,18000,32000,52000];
  const nearest=capacities.reduce((best,value,index)=>
    Math.abs(value-legacyCapacity)<Math.abs(capacities[best]!-legacyCapacity)?index:best,0);
  return {progressIndex:nearest,legacyCapacity,legacyAccessCapacity};
}
