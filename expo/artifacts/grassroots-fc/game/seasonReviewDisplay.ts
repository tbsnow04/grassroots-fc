import type { SeasonAward, SeasonObjective, SeasonReview } from './types';

type LeagueAwardKey='playerOfSeason'|'topScorer'|'youngPlayer';
const LEAGUE_AWARD_TITLES:readonly [LeagueAwardKey,string][]=[
  ['playerOfSeason','Player of the Season'],
  ['topScorer','Top scorer'],
  ['youngPlayer','Young Player'],
];

export interface GroupedSeasonAward {
  award:SeasonAward;
  titles:string[];
}

function ordinal(position:number):string {
  const lastTwo=position%100;
  const suffix=lastTwo>=11&&lastTwo<=13?'th':
    position%10===1?'st':position%10===2?'nd':position%10===3?'rd':'th';
  return `${position}${suffix}`;
}

export function objectiveResultText(
  objective:Pick<SeasonObjective,'kind'|'title'|'progress'|'target'>,
  finalPosition=objective.progress,
):string {
  if(objective.kind!=='position')return `${objective.title} · ${objective.progress}/${objective.target}`;
  const target=objective.target===1?'1st':`top ${objective.target}`;
  return `Finished ${ordinal(finalPosition)} · needed ${target}`;
}

export function groupSeasonAwards(
  awards:Pick<SeasonReview['awards'],LeagueAwardKey>,
):GroupedSeasonAward[] {
  const groups=new Map<number,GroupedSeasonAward>();
  for(const [key,title] of LEAGUE_AWARD_TITLES) {
    const award=awards[key];
    if(!award)continue;
    const group=groups.get(award.playerId);
    if(group)group.titles.push(title);
    else groups.set(award.playerId,{award,titles:[title]});
  }
  return [...groups.values()];
}

export function seasonAwardGroupTitle(titles:string[]):string {
  return titles.length>=3?`Clean sweep: ${titles.join(', ')}`:titles.join(', ');
}
