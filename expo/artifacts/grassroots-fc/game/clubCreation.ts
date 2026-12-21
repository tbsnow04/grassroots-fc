import type { Badge, BadgeShape, Kit } from './clubIdentity';
import { COLOURS } from './clubIdentity';
import type { Club, ClubRegion, GroundStyle, StartingSquad } from './types';
import { ATTRIBUTES, overallRating } from './players';
import { roleForOverall, weeklyWageForOverall } from './contracts';
import { clamp } from './random';

export const CLUB_REGIONS:ClubRegion[]=[
  'North East','North West','Yorkshire','Midlands','East','South East','South West',
];
export const CLUB_ENDINGS=['Town','United','City','Athletic','Rovers','Wanderers','Albion','Borough','Sporting','FC'] as const;
export const GROUND_STYLES:GroundStyle[]=['Traditional','Industrial','Modern','Coastal','Parkland','City','Hills'];
export const STARTING_SQUADS:StartingSquad[]=['Young and hungry','Balanced','Experienced'];

export const TOWNS_BY_REGION:Record<ClubRegion,readonly string[]>={
  'North East':['Newcastle upon Tyne','Gateshead','Sunderland','Durham','Darlington','Hartlepool','Middlesbrough','Stockton-on-Tees','Ashington','Blyth','Hexham','Morpeth','Berwick-upon-Tweed','Bishop Auckland','Redcar','Washington','North Shields'],
  'North West':['Manchester','Liverpool','Bolton','Preston','Warrington','Wigan','Carlisle','Lancaster','Blackpool','Chester','Stockport','Salford','Oldham','Rochdale','Bury','Burnley','Blackburn','St Helens'],
  Yorkshire:['Leeds','Sheffield','York','Bradford','Huddersfield','Halifax','Barnsley','Doncaster','Rotherham','Wakefield','Harrogate','Scarborough','Whitby','Beverley','Hull','Keighley','Pontefract'],
  Midlands:['Birmingham','Coventry','Leicester','Nottingham','Derby','Stoke-on-Trent','Wolverhampton','Worcester','Hereford','Shrewsbury','Telford','Lichfield','Burton upon Trent','Nuneaton','Rugby','Solihull','Walsall','Dudley'],
  East:['Cambridge','Norwich','Ipswich','Peterborough','Lincoln','Chelmsford','Colchester','Great Yarmouth','King’s Lynn','Lowestoft','Southend-on-Sea','Bury St Edmunds','Thetford','Huntingdon','Ely','Wisbech','Clacton-on-Sea'],
  'South East':['London','Brighton','Oxford','Reading','Southampton','Portsmouth','Winchester','Canterbury','Dover','Maidstone','Guildford','Crawley','Hastings','Eastbourne','Chichester','Milton Keynes','Aylesbury'],
  'South West':['Bristol','Exeter','Plymouth','Bath','Gloucester','Cheltenham','Taunton','Truro','Falmouth','Torquay','Bournemouth','Poole','Swindon','Salisbury','Weston-super-Mare','Barnstaple'],
};
export const ENGLISH_TOWNS=CLUB_REGIONS.flatMap(region=>
  TOWNS_BY_REGION[region].map(name=>({name,region})),
);

export const NATIONAL_LEAGUE_CLUBS=[
  {id:'non-league-briar-moors',name:'Briar Moors',town:'Briar Moors',region:'North East'},
  {id:'non-league-eastvale-athletic',name:'Eastvale Athletic',town:'Eastvale',region:'South East'},
  {id:'non-league-fenwick-town',name:'Fenwick Town',town:'Fenwick',region:'North West'},
  {id:'non-league-westmere-rovers',name:'Westmere Rovers',town:'Westmere',region:'South West'},
  {id:'club-28',name:'Mereford Town',town:'Mereford',region:'Yorkshire'},
  {id:'club-29',name:'Barrowden Athletic',town:'Barrowden',region:'East'},
  {id:'club-30',name:'Kingsmarsh Rovers',town:'Kingsmarsh',region:'Midlands'},
  {id:'club-31',name:'Woldmere FC',town:'Woldmere',region:'South East'},
] as const satisfies ReadonlyArray<{id:string;name:string;town:string;region:ClubRegion}>;

/** The AI clubs use fictional home towns; the suggested English towns stay available to the player. */
export const AI_CLUB_LOCATIONS:Array<{town:string;region:ClubRegion}>= [
  {town:'Frostgate',region:'North East'},{town:'Ironbridge',region:'North West'},
  {town:'Redwood',region:'Yorkshire'},{town:'Cobalt',region:'Midlands'},
  {town:'Ashford',region:'East'},{town:'Marlowe',region:'South East'},
  {town:'Thistledown',region:'South West'},{town:'Brambleford',region:'North East'},
  {town:'Eastmere',region:'North West'},{town:'Kingswell',region:'Yorkshire'},
  {town:'Northwick',region:'Midlands'},{town:'Stonehaven',region:'East'},
  {town:'Westbrook',region:'South East'},{town:'Oakridge',region:'South West'},
  {town:'Harbour Vale',region:'North East'},{town:'Aldercrest',region:'North West'},
  {town:'Blackwater',region:'Yorkshire'},{town:'Crownfield',region:'Midlands'},
  {town:'Dunwick',region:'East'},{town:'Elmstead',region:'South East'},
  {town:'Highmoor',region:'South West'},{town:'Ridgeway',region:'North West'},
  {town:'Silverlake',region:'South West'},
  ...NATIONAL_LEAGUE_CLUBS.map(({town,region})=>({town,region})),
];

export const DEFAULT_HOME_KIT:Kit={
  pattern:'stripes',main:COLOURS.navy,second:COLOURS.amber,trim:COLOURS.amber,
  collar:'polo',shorts:COLOURS.navy,socks:COLOURS.navy,sockBand:COLOURS.amber,
  shortsFollowShirt:true,socksFollowShirt:true,
};
export const DEFAULT_AWAY_KIT:Kit={
  pattern:'sash',main:COLOURS.white,second:COLOURS.navy,trim:COLOURS.amber,
  collar:'v',shorts:COLOURS.white,socks:COLOURS.white,sockBand:COLOURS.navy,
  shortsFollowShirt:true,socksFollowShirt:true,
};
export const DEFAULT_BADGE:Badge={
  shape:'crest',symbol:'emblem-castle',background:'plain',field:COLOURS.navy,
  second:COLOURS.amber,metal:COLOURS.amber,name:'ASHBROOK TOWN',est:'2026',
};
export function badgeEstText(shape:BadgeShape,year='2026'):string {
  return shape==='crest'||shape==='roundel'?year:`EST. ${year}`;
}

export interface ClubSetup {
  town:string;
  region:ClubRegion;
  ending:string;
  nickname:string;
  managerName:string;
  groundStyle:GroundStyle;
  groundName:string;
  startingSquad:StartingSquad;
  rivalId:string;
  rivalDistanceMiles:number;
  derbyName:string;
  identity:{home:Kit;away:Kit;badge:Badge};
}
export function defaultClubSetup(startingSquad:StartingSquad='Young and hungry'):ClubSetup {
  return {
    town:'Ashbrook',region:'North West',ending:'Town',nickname:'The Castle',
    managerName:'J. Hartley',groundStyle:'Traditional',groundName:'Brook Lane',startingSquad,
    rivalId:'club-2',rivalDistanceMiles:rivalryDistance('Ashbrook','club-2'),derbyName:'The Brook Derby',
    identity:{
      home:{...DEFAULT_HOME_KIT},away:{...DEFAULT_AWAY_KIT},badge:{...DEFAULT_BADGE},
    },
  };
}
export function clubNameFor(town:string,ending:string):string {
  const cleanTown=town.trim().replace(/\s+/g,' ');
  return `${cleanTown} ${ending}`.trim();
}
export function nicknameSuggestions(town:string):string[] {
  const parts=town.trim().split(/\s+/).filter(Boolean);
  const finalPart=parts.at(-1)??'Town';
  const root=finalPart.match(/(?:brook|burn|beck|stream|ford|bridge|wood|gate|field|wick|ham|ton)$/i)?.[0]??finalPart;
  const display=root[0]!.toLocaleUpperCase('en-GB')+root.slice(1);
  return [...new Set(['The Castle','The Town',`The ${display}`])].slice(0,3);
}
function stableHash(value:string):number {
  let hash=2166136261;
  for(const char of value)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return hash>>>0;
}
export function rivalryDistance(town:string,clubId:string):number {
  return 9+(stableHash(`${town.toLocaleLowerCase('en-GB')}:${clubId}`)%32);
}
export function derbyNameFor(index:number):string {
  return ['The Brook Derby','The Castle Derby','The North West Derby','The Coast Road Derby'][index%4]!;
}

export function applyStartingSquad(club:Club,startingSquad:StartingSquad,division:number):void {
  if(startingSquad==='Balanced') {
    for(const player of club.squad) {
      player.wonderkidGem=false;
      player.wonderkidDiscovered=false;
    }
    return;
  }
  const basePayroll=club.squad.reduce((sum,player)=>sum+player.contract.weeklyWage,0);
  for(const player of club.squad) {
    if(startingSquad==='Young and hungry') {
      player.age=clamp(player.age-4,18,25);
      ATTRIBUTES.forEach(attribute=>{player[attribute]=clamp(player[attribute]-4,1,99);});
    } else {
      player.age=clamp(player.age+4,24,35);
      ATTRIBUTES.forEach(attribute=>{player[attribute]=clamp(player[attribute]+3,1,99);});
    }
    player.overall=overallRating(player);
    if(startingSquad==='Young and hungry') {
      player.potential=clamp(Math.max(player.overall+12,player.potential+8),player.overall,96);
    } else {
      player.potential=Math.max(player.overall,Math.min(player.potential,player.overall+5));
    }
    player.wonderkidGem=false;
    player.wonderkidDiscovered=false;
  }
  const fairPayroll=club.squad.reduce((sum,player)=>sum+weeklyWageForOverall(player.overall,division),0);
  const targetRatio=startingSquad==='Young and hungry'?.85:1.15;
  const wageScale=basePayroll*targetRatio/Math.max(1,fairPayroll);
  for(const player of club.squad) {
    player.contract.weeklyWage=Math.round(weeklyWageForOverall(player.overall,division)*wageScale);
    player.contract.role=roleForOverall(player.overall);
  }
}
