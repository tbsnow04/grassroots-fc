import type { GameState } from '../game/types';
import { NATIONAL_LEAGUE_CLUBS } from '../game/clubCreation';

/** Convert a current game into the previous 24-club, three-division save shape for migration tests. */
export function asLegacyThreeDivisionSave(game:GameState,version:3|4|5|6=6):Record<string,any> {
  const legacy=JSON.parse(JSON.stringify(game)) as Record<string,any>;
  const nationalIds=new Set(NATIONAL_LEAGUE_CLUBS.map(club=>club.id));
  legacy.clubs=legacy.clubs.filter((club:any)=>club.division>0)
    .map((club:any)=>({...club,division:club.division-1}));
  legacy.leagues=legacy.leagues.filter((league:any)=>league.division>0)
    .map((league:any)=>({...league,division:league.division-1}));
  legacy.division=Math.max(0,legacy.division-1);
  legacy.aiQualityTargets=legacy.aiQualityTargets?.slice(1);
  legacy.lastRound=(legacy.lastRound??[]).filter((result:any)=>
    !nationalIds.has(result.homeId)&&!nationalIds.has(result.awayId));
  legacy.totals={
    ...legacy.totals,
    games:legacy.leagues.reduce((sum:number,league:any)=>sum+league.totals.games,0),
    goals:legacy.leagues.reduce((sum:number,league:any)=>sum+league.totals.goals,0),
    homeWins:legacy.leagues.reduce((sum:number,league:any)=>sum+league.totals.homeWins,0),
    draws:legacy.leagues.reduce((sum:number,league:any)=>sum+league.totals.draws,0),
    awayWins:legacy.leagues.reduce((sum:number,league:any)=>sum+league.totals.awayWins,0),
  };
  legacy.summaries=(legacy.summaries??[]).map((summary:any)=>({
    ...summary,division:summary.division-1,
    topAiClubs:summary.topAiClubs.filter((club:any)=>club.division>0)
      .map((club:any)=>({...club,division:club.division-1})),
    aiClubs:summary.aiClubs.filter((club:any)=>club.division>0)
      .map((club:any)=>({...club,division:club.division-1})),
    divisionStats:summary.divisionStats.filter((item:any)=>item.division>0)
      .map((item:any)=>({...item,division:item.division-1})),
  }));
  delete legacy.seasonStartingCash;
  delete legacy.lastSeasonReview;
  delete legacy.seasonReviewPending;
  legacy.version=version;
  return legacy;
}
