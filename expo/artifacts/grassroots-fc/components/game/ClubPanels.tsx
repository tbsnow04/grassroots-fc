import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInUp, SlideInLeft, SlideInRight, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { DIVISIONS, divisionState, sortedTable, prizeMoney } from '@/game/league';
import { matchdayBudget, projectedSeasonEndBalance } from '@/game/finances';
import { academyWages } from '@/game/academy';
import { averageAge } from '@/game/players';
import { startingXI, teamStrength } from '@/game/lineup';
import {
  buildFacility, buildGround, clubCrowdDemand, FACILITIES, loanEligibility,
  ownsShop, PROGRESSION, progressionCost, stageRequirements, stadiumCapacity,
  womenGroundCapacity,
} from '@/game/progression';
import { currentClubPosition } from '@/game/objectives';
import { academyAgeLimitPlayers } from '@/game/academy';
import { AnimatedCount, AnimatedProgress, Button, Line, money, Note, Panel, s } from './UI';
import { AppText as Text } from './AppText';
import { duplicateSurnamePlayerIds, formatPlayerName, formatPlayerNamesInText } from './playerBadges';
import colors, { compact } from '@/constants/colors';
import { ClubBadge } from './ClubBadge';
import { RealisticKitPreview } from './RealisticKitPreview';
import { stadiumImage, womensGroundImage } from './stadiumAssets';
import type { GroundStyle } from '@/game/types';
export function ClubPanel({onPlayMatch,onViewLatestMatch,onOpenAcademy,onOpenInjuries,onOpenEndingContracts,onOpenSeasonReview,onEditIdentity,
  onOpenGround,onOpenFinances,showMatchPreview=true,showClubDetails=true}:{
  onPlayMatch:()=>void;onViewLatestMatch:()=>void;onOpenAcademy:()=>void;onOpenInjuries:()=>void;
  onOpenEndingContracts:()=>void;onOpenSeasonReview:()=>void;onEditIdentity?:()=>void;
  onOpenGround?:()=>void;onOpenFinances?:()=>void;
  showMatchPreview?:boolean;showClubDetails?:boolean;
}) {
  const {game}=useGame();
  const reduceMotion=useReducedMotion();
  const kickScale=useSharedValue(1);
  useEffect(()=>{
    if(!reduceMotion&&showMatchPreview)kickScale.value=withSequence(
      withTiming(1.035,{duration:240}),withTiming(1,{duration:360}),
    );
  },[reduceMotion,showMatchPreview,game?.round,kickScale]);
  const kickPulseStyle=useAnimatedStyle(()=>({transform:[{scale:kickScale.value}]}));
  if(!game) return null;
  const league=divisionState(game);
  const club=ownClub(game),fixture=game.round<14
    ?league.schedule[game.round]?.find(f=>f.homeId===club.id||f.awayId===club.id):undefined;
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const home=fixture?.homeId===club.id,opponent=fixture
    ?game.clubs.find(c=>c.id===(home?fixture.awayId:fixture.homeId)):undefined;
  const homeTeam=home?club:opponent,awayTeam=home?opponent:club;
  const homeIdentity=homeTeam?.identity,awayIdentity=awayTeam?.identity;
  const isDerby=Boolean(opponent&&opponent.id===club.rivalId);
  const derbyHistory=(game.derbyHistory??[]).filter(result=>
    (result.homeId===club.id&&result.awayId===club.rivalId)
      ||(result.awayId===club.id&&result.homeId===club.rivalId),
  );
  const lastDerby=derbyHistory.at(-1);
  const latestMatchIsPair=Boolean(game.lastMatch&&opponent
    &&((game.lastMatch.homeId===club.id&&game.lastMatch.awayId===opponent.id)
      ||(game.lastMatch.awayId===club.id&&game.lastMatch.homeId===opponent.id)));
  const lastMeeting=isDerby?lastDerby:latestMatchIsPair?game.lastMatch:undefined;
  const lastMeetingText=(teamId:string|undefined)=>{
    if(!lastMeeting||!teamId)return 'No previous meeting';
    const scored=lastMeeting.homeId===teamId?lastMeeting.homeGoals:lastMeeting.awayGoals;
    const conceded=lastMeeting.homeId===teamId?lastMeeting.awayGoals:lastMeeting.homeGoals;
    return `${scored>conceded?'Won':scored===conceded?'Drew':'Lost'} ${scored}–${conceded}`;
  };
  const derbyRecord=derbyHistory.reduce((record,result)=>{
    const ownGoals=result.homeId===club.id?result.homeGoals:result.awayGoals;
    const rivalGoals=result.homeId===club.id?result.awayGoals:result.homeGoals;
    if(ownGoals>rivalGoals)record.wins++;
    else if(ownGoals===rivalGoals)record.draws++;
    else record.losses++;
    return record;
  },{wins:0,draws:0,losses:0});
  const position=sortedTable(league.table).findIndex(t=>t.clubId===club.id)+1;
  const groundStep=PROGRESSION[game.progressIndex]??PROGRESSION[0]!;
  const nextGroundStep=PROGRESSION[game.progressIndex+1];
  const groundCapacity=stadiumCapacity(game);
  const injuredCount=club.squad.filter(player=>player.injury>0).length;
  const suspendedCount=club.squad.filter(player=>player.ban>0).length;
  const expiring=club.squad.filter(player=>player.contract.endSeason<=game.season);
  const last=game.lastMatch,summary=game.summaries.at(-1);
  const overdue=academyAgeLimitPlayers(game),approaching=game.academy.players.filter(p=>p.age===18&&!p.onLoan);
  return <>
    {showClubDetails&&<View testID="club-dashboard" style={styles.clubDashboard}>
      <Animated.View entering={reduceMotion?undefined:FadeInUp.duration(300)}>
        <View style={styles.groundHero}>
          <View style={styles.groundHeroCopy}>
            <Text style={styles.groundKicker}>YOUR GROUND · {money(game.cash)}</Text>
            <Text style={styles.groundTitle}>{groundStep.label}</Text>
            <Text style={styles.groundStage}>Stage {game.progressIndex+1} of {PROGRESSION.length} · {club.groundStyle??'Club'} ground · {groundCapacity.toLocaleString()} seats</Text>
            <AnimatedProgress progress={(game.progressIndex+1)/PROGRESSION.length} color={colors.light.accent}
              trackColor="rgba(255,255,255,.3)" style={styles.groundProgress}/>
          </View>
        </View>
      </Animated.View>
      {!!nextGroundStep&&<Animated.View entering={reduceMotion?undefined:FadeInUp.delay(70).duration(300)}>
        <Pressable testID="club-next-build-card" accessibilityRole="button" accessibilityLabel={`Next build ${nextGroundStep.label}, ${money(progressionCost(game.progressIndex+1))}. Open ground development`}
          onPress={onOpenGround} style={styles.nextBuildCard}>
          <View style={styles.nextBuildHead}><Text style={styles.nextBuildTitle}>Next: {nextGroundStep.label}</Text>
            <Text style={styles.nextBuildCost}>{money(progressionCost(game.progressIndex+1))}</Text></View>
          <Text style={styles.nextBuildEffect}>{nextGroundStep.effect}</Text>
          <View style={styles.buildAction}><Text style={styles.buildActionText}>View ground development</Text></View>
        </Pressable>
      </Animated.View>}
      <View style={styles.clubTileGrid}>
        <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(120).duration(280)} style={styles.clubTileWrap}>
          <Pressable testID="club-tile-finances" accessibilityRole="button" onPress={onOpenFinances} style={styles.clubTile}>
            <View style={styles.clubTileIcon}><Feather name="dollar-sign" size={compact(17)} color={colors.light.accent}/></View>
            <Text style={styles.clubTileLabel}>Finances</Text>
            <Text style={styles.clubTileValue}>{money(game.totals.operatingNet)}</Text><Text style={styles.clubTileNote}>Operating net</Text>
          </Pressable>
        </Animated.View>
        <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(160).duration(280)} style={styles.clubTileWrap}>
          <Pressable testID="club-tile-facilities" accessibilityRole="button" onPress={onOpenGround} style={styles.clubTile}>
            <View style={styles.clubTileIcon}><Feather name="home" size={compact(17)} color={colors.light.accent}/></View>
            <Text style={styles.clubTileLabel}>Facilities</Text>
            <Text style={styles.clubTileValue}>{game.facilities.length} built</Text><Text style={styles.clubTileNote}>Club development</Text>
          </Pressable>
        </Animated.View>
        <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(200).duration(280)} style={styles.clubTileWrap}>
          <View style={styles.clubTile}>
            <View style={styles.clubTileIcon}><Feather name="flag" size={compact(17)} color={colors.light.accent}/></View>
            <Text style={styles.clubTileLabel}>Board objectives</Text>
            <Text style={styles.clubTileValue}>{game.objectives.main.completed?'On track':'In progress'}</Text>
            <Text numberOfLines={2} style={styles.clubTileNote}>{game.objectives.main.title}</Text>
          </View>
        </Animated.View>
        <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(240).duration(280)} style={styles.clubTileWrap}>
          <Pressable testID="club-edit-identity" accessibilityRole="button" onPress={onEditIdentity} style={styles.clubTile}>
            <View style={styles.clubTileIcon}><Feather name="shield" size={compact(17)} color={colors.light.accent}/></View>
            <Text style={styles.clubTileLabel}>Kits and badge</Text>
            <Text numberOfLines={1} style={styles.clubTileValue}>{club.name}</Text><Text style={styles.clubTileNote}>Edit club identity</Text>
          </Pressable>
        </Animated.View>
      </View>
    </View>}
    {showClubDetails&&(game.academy.candidates.length>0||overdue.length>0||approaching.length>0)&&<Panel title="Youth Academy notice">
      {game.academy.candidates.length>0&&<Note>{game.academy.candidates.length} candidates are waiting for a decision. Any unsigned candidates are released when the first match is played.</Note>}
      {approaching.length>0&&<Note>{approaching.map(p=>formatPlayerName(p,duplicateIds)).join(', ')} {approaching.length===1?'is':'are'} 18. Plan promotion or release before the following season.</Note>}
      {overdue.length>0&&<Text style={[s.text,{fontWeight:'700'}]}>Season start is blocked until {overdue.map(p=>formatPlayerName(p,duplicateIds)).join(', ')} {overdue.length===1?'is':'are'} promoted or released.</Text>}
      <Button title="Open Youth Academy" secondary id="club-open-academy" onPress={onOpenAcademy}/>
    </Panel>}
    {showClubDetails&&game.seasonReviewPending&&<Panel title={`Season ${game.season} review in progress`}>
      <Note>Contracts, free agents and club recruitment wait until you start the next season.</Note>
      <Button title="Continue season review" id="club-resume-season-review" onPress={onOpenSeasonReview}/>
    </Panel>}
    {showClubDetails&&!game.seasonReviewPending&&game.lastSeasonReview&&<Panel title={`Season ${game.lastSeasonReview.season} complete`}>
      <Text style={s.text}>{summary?.outcome??'Season complete'} · finished {game.lastSeasonReview.position} in {DIVISIONS[game.lastSeasonReview.division]!.name}.</Text>
      <Button title="Last season review" secondary id="club-last-season-review" onPress={onOpenSeasonReview}/>
    </Panel>}
    {showMatchPreview&&<Animated.View entering={reduceMotion?undefined:FadeInUp.delay(55).duration(320)}>
      <Panel title={fixture&&opponent?'Match preview':'Season review'}>
      {fixture&&opponent
        ?<>
      <View style={[styles.matchStage,{backgroundColor:club.identity?.home.main??colors.light.primary}]}>
        <View style={[styles.matchStageAway,{backgroundColor:opponent.identity?.away.main??'#2861b2'}]}/>
        <Text style={styles.matchEyebrow}>ROUND {game.round+1} · SAT 15:00</Text>
        <Text style={styles.matchTitle}>{isDerby?(club.derbyName??'Derby day'):'Matchday'}</Text>
        <View testID="next-match-teams" style={styles.matchTeams}>
          <View testID="next-match-home" style={styles.matchTeam}>
            {homeIdentity&&<Animated.View key={`home-kit-${game.round}`} style={styles.matchKit}
              entering={reduceMotion?undefined:SlideInLeft.duration(420)}>
              <RealisticKitPreview testID="next-match-home-shirt" kit={homeIdentity.home} badge={homeIdentity.badge} piece="shirt"/>
            </Animated.View>}
            <View style={styles.matchTeamNameRow}><ClubBadge testID="next-match-home-badge" club={home?club:opponent} size={22}/>
              <Text testID="next-match-home-name" numberOfLines={1} style={styles.matchTeamName}>{home?club.name:opponent.name}</Text></View>
            <Text style={styles.matchForm}>{(()=>{const form=league.table.find(row=>row.clubId===homeTeam?.id);return form?`${form.w}W ${form.d}D ${form.l}L`:'No form yet';})()}</Text>
          </View>
          <Animated.View entering={reduceMotion?undefined:ZoomIn.duration(300)} style={styles.vsBadge}><Text style={styles.vsBadgeText}>VS</Text></Animated.View>
          <View testID="next-match-away" style={styles.matchTeam}>
            {awayIdentity&&<Animated.View key={`away-kit-${game.round}`} style={styles.matchKit}
              entering={reduceMotion?undefined:SlideInRight.duration(420)}>
              <RealisticKitPreview testID="next-match-away-shirt" kit={awayIdentity.away} badge={awayIdentity.badge} piece="shirt"/>
            </Animated.View>}
            <View style={styles.matchTeamNameRow}><ClubBadge testID="next-match-away-badge" club={home?opponent:club} size={22}/>
              <Text testID="next-match-away-name" numberOfLines={1} style={styles.matchTeamName}>{home?opponent.name:club.name}</Text></View>
            <Text style={styles.matchForm}>{(()=>{const form=league.table.find(row=>row.clubId===awayTeam?.id);return form?`${form.w}W ${form.d}D ${form.l}L`:'No form yet';})()}</Text>
          </View>
        </View>
        {isDerby&&<Text style={styles.derbyLabel}>DERBY · {club.derbyName??'Local rivalry'}</Text>}
      </View>
      <View style={styles.comparisonCard}>
        <CompareLine label="League position" left={`${position}${position===1?'st':position===2?'nd':position===3?'rd':'th'}`}
          right={`${sortedTable(league.table).findIndex(row=>row.clubId===opponent.id)+1}${sortedTable(league.table).findIndex(row=>row.clubId===opponent.id)+1===1?'st':sortedTable(league.table).findIndex(row=>row.clubId===opponent.id)+1===2?'nd':sortedTable(league.table).findIndex(row=>row.clubId===opponent.id)+1===3?'rd':'th'}`}/>
        <CompareLine label="Squad rating" left={teamStrength(club).toFixed(0)} right={teamStrength(opponent).toFixed(0)}/>
        <CompareLine label="Season form · W / D / L" left={`${sortedTable(league.table).find(row=>row.clubId===homeTeam?.id)?.w??0} / ${sortedTable(league.table).find(row=>row.clubId===homeTeam?.id)?.d??0} / ${sortedTable(league.table).find(row=>row.clubId===homeTeam?.id)?.l??0}`}
          right={`${sortedTable(league.table).find(row=>row.clubId===awayTeam?.id)?.w??0} / ${sortedTable(league.table).find(row=>row.clubId===awayTeam?.id)?.d??0} / ${sortedTable(league.table).find(row=>row.clubId===awayTeam?.id)?.l??0}`}/>
        <CompareLine label="Last meeting" left={lastMeetingText(homeTeam?.id)} right={lastMeetingText(awayTeam?.id)}/>
        <View style={styles.atmosphereHead}><Text style={styles.atmosphereLabel}>Atmosphere</Text>
          <Text style={styles.atmosphereValue}>{club.fanInterest>=75?'Electric':club.fanInterest>=45?'Lively':'Building'} · {Math.round(club.fanInterest)}</Text></View>
        <AnimatedProgress progress={club.fanInterest/100} color={colors.light.accent}
          trackColor={colors.light.secondary} style={styles.atmosphereTrack}/>
      </View>
      <View style={styles.keyPlayers}>
        {[club,opponent].map((side,index)=>{
          const player=startingXI(side).slice().sort((a,b)=>b.overall-a.overall)[0];
          return <View key={side.id} style={[styles.keyPlayer,index===1&&styles.keyPlayerAway]}>
            <Text style={styles.keyLabel}>KEY PLAYER</Text><Text numberOfLines={1} style={styles.keyName}>{player?formatPlayerName(player,duplicateIds):'No starter selected'}</Text>
            <Text style={styles.keyMeta}>{player?`${player.subPosition} · ${player.overall} OVR`:'Set your lineup'}</Text>
          </View>;
        })}
      </View>
      {startingXI(club).length<11&&<Note>Your side is short because of injuries or suspensions. Change formation or recruit cover; unavailable players will not play.</Note>}
      <Animated.View style={kickPulseStyle}><Button title="Pick lineup and kick off" id="play-match" onPress={onPlayMatch}/></Animated.View>
      <Note>Saves the first half before playback. Other fixtures finish after your half-time decision.</Note>
        </>
        :<Note>All 14 rounds are complete. Open the season review to see the final tables and start the next season.</Note>}
      </Panel>
    </Animated.View>}
    {showClubDetails&&<Panel title="Squad and club links">
      {club.rivalId&&<Line label={`${game.clubs.find(item=>item.id===club.rivalId)?.name??'Local rival'} derby record`}
        value={`${derbyRecord.wins}–${derbyRecord.draws}–${derbyRecord.losses}`}/>}
      {game.round>=7&&expiring.length>0&&<Pressable
        accessibilityRole="button"
        accessibilityLabel={`${expiring.length} contracts end this season. Open Squad Hub filtered to Ending.`}
        testID="club-contract-expiry-link"
        onPress={onOpenEndingContracts}
        style={styles.contractExpiryLink}>
        <Text style={styles.contractExpiryText}>{expiring.length} contracts end this season</Text>
      </Pressable>}
      {game.round>=11&&expiring.length>0&&<Text testID="club-leaving-contract-notice" style={s.note}>
        These players will leave after this season unless renewed: {formatPlayerNamesInText(
          expiring.map(player=>player.name).join(', '),[...club.squad,...game.academy.players,...game.academy.candidates],duplicateIds,
        )}.
      </Text>}
      {(injuredCount>0||suspendedCount>0)&&<Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open availability: ${injuredCount} injured, ${suspendedCount} suspended`}
        testID="club-injuries-link"
        onPress={onOpenInjuries}
        style={styles.availabilityLink}>
        <Text style={styles.availabilityText}>
          {[injuredCount>0?`${injuredCount} ${injuredCount===1?'player':'players'} injured`:null,
            suspendedCount>0?`${suspendedCount} suspended`:null].filter(Boolean).join(' · ')}
        </Text>
      </Pressable>}
      <Line label="Approach" value={`${club.formation} · ${club.style}`}/>
    </Panel>}
    {showClubDetails&&<Panel title="Board objectives">
      <Text style={s.heading}>Main · {game.objectives.main.title}</Text>
      <Line label="Current league position" value={`${currentClubPosition(game)} / 8 · target ${game.objectives.main.target} or higher`}/>
      <Text style={s.heading}>Side · {game.objectives.side.title}</Text>
      <Line label="Progress" value={`${game.objectives.side.progress} / ${game.objectives.side.target}${game.objectives.side.completed?' · complete':''}`}/>
      <Note>Main reward: about 5% of typical season income and 5 fan interest. Side reward: about 2% and 2 fan interest. There is no dismissal penalty.</Note>
    </Panel>}
    {showClubDetails&&last&&<Panel title="Last match">
      <Text style={s.heading}>{game.clubs.find(c=>c.id===last.homeId)!.name} {last.homeGoals} – {last.awayGoals} {game.clubs.find(c=>c.id===last.awayId)!.name}</Text>
      <Button title="Open match summary" secondary id="open-latest-match-summary" onPress={onViewLatestMatch}/>
      <Note>Scores and statistics are always shown home team first.</Note>
      <Line label="Shots / on target" value={`${last.homeShots} / ${last.homeSOT} — ${last.awayShots} / ${last.awaySOT}`}/>
      <Line label="Possession" value={`${last.homePossession}% — ${100-last.homePossession}%`}/>
      <Line label="Corners / fouls" value={`${last.homeCorners} / ${last.homeFouls} — ${last.awayCorners} / ${last.awayFouls}`}/>
    </Panel>}
  </>;
}
export function LeaguePanel() {
  const {game}=useGame();const [clubId,setClubId]=useState<string|null>(null);
  const [selectedDivision,setSelectedDivision]=useState<number|null>(null);
  if(!game) return null;
  const division=selectedDivision??game.division,league=divisionState(game,division);
  const selected=game.clubs.find(c=>c.id===clubId);
  const selectedDuplicateIds=selected?duplicateSurnamePlayerIds([
    ...selected.squad,
    ...(selected.id===game.ownClubId?[...game.academy.players,...game.academy.candidates]:[]),
  ]):new Set<number>();
  return <>
    <Panel title={DIVISIONS[division]!.name}>
      <View style={s.row}>{DIVISIONS.map((d,i)=><Button key={i} title={d.name} secondary={i!==division} onPress={()=>{setSelectedDivision(i);setClubId(null);}}/>)}</View>
      <Note>Season {game.season} · {game.round}/14 rounds complete. Sort: points, goal difference, goals scored.</Note>
      <Text style={s.note}>P = played · GD = goal difference · Pts = points</Text>
      {sortedTable(league.table).map((row,index)=>{
        const team=game.clubs.find(c=>c.id===row.clubId)!;
        return <Pressable key={row.clubId} testID={`league-club-row-${row.clubId}`}
          accessibilityRole="button" accessibilityLabel={`Open ${team.name} squad`}
          onPress={()=>setClubId(row.clubId===clubId?null:row.clubId)} style={styles.leagueRow}>
          <View style={s.line}>
            <ClubBadge club={team} size={24}/>
            <Text numberOfLines={1} style={[s.text,{flex:1,fontWeight:row.clubId===game.ownClubId?'700':'400'}]}>{index+1}. {team.name}</Text>
            <Text style={s.value}>{row.pts} Pts · {row.gf-row.ga} GD</Text>
          </View>
          <Text style={s.note}>{row.p} P · W {row.w} · D {row.d} · L {row.l} · Goals {row.gf}–{row.ga}</Text>
        </Pressable>;
      })}
      <Note>All four divisions are simulated. Top two and bottom two exchange places at each boundary; clubs keep their identities and squads.</Note>
    </Panel>
    {selected&&<View testID={`league-selected-${selected.id}`}><Panel title={`${selected.name} · squad`}>
      <Note>{selected.squad.length} players · average age {averageAge(selected.squad).toFixed(1)}</Note>
      {selected.squad.map(p=><Line key={p.id} label={`${formatPlayerName(p,selectedDuplicateIds)} · ${p.subPosition} · ${p.age}`} value={`${p.overall} OVR${p.injury?' · Injured':''}${p.ban?' · Banned':''}`}/>)}
    </Panel></View>}
    <Panel title="Next round">
      {game.round<14?league.schedule[game.round]!.map(f=>{
        const home=game.clubs.find(c=>c.id===f.homeId)!,away=game.clubs.find(c=>c.id===f.awayId)!;
        const derby=(home.id===game.ownClubId&&away.id===ownClub(game).rivalId)
          ||(away.id===game.ownClubId&&home.id===ownClub(game).rivalId);
        return <View key={f.homeId} style={s.row}>
          <ClubBadge club={home} size={22}/><Text style={s.text}>{home.name}</Text>
          <Text style={s.note}>vs</Text><ClubBadge club={away} size={22}/><Text style={s.text}>{away.name}</Text>
          {derby&&<Text style={styles.derbyLabel}>Derby</Text>}
        </View>;
      }):<Note>The season is complete. Review the final table before starting the next season.</Note>}
    </Panel>
    {!!game.lastRound.length&&<Panel title="Latest results">
      {game.lastRound.map(r=>{
        const home=game.clubs.find(c=>c.id===r.homeId)!,away=game.clubs.find(c=>c.id===r.awayId)!;
        return <View key={r.homeId} style={s.row}>
          <ClubBadge club={home} size={22}/><Text style={s.text}>{home.name}</Text>
          <Text style={s.value}>{r.homeGoals}–{r.awayGoals}</Text><ClubBadge club={away} size={22}/>
          <Text style={s.text}>{away.name}</Text>
        </View>;
      })}
    </Panel>}
  </>;
}
export function FinancesPanel() {
  const {game}=useGame();if(!game) return null;
  const home=matchdayBudget(game,true),away=matchdayBudget(game,false);
  const own=ownClub(game);
  const nameRecords=[
    ...game.clubs.flatMap(club=>club.squad),
    ...game.market.map(item=>item.player),
    ...game.academy.players,...game.academy.candidates,
  ];
  const duplicateIds=new Set<number>();
  game.clubs.forEach(club=>duplicateSurnamePlayerIds(club.squad).forEach(id=>duplicateIds.add(id)));
  duplicateSurnamePlayerIds([...own.squad,...game.academy.players,...game.academy.candidates])
    .forEach(id=>duplicateIds.add(id));
  duplicateSurnamePlayerIds([...own.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player)])
    .forEach(id=>duplicateIds.add(id));
  return <>
    <Panel>
      <Line label="Available cash" value={money(game.cash)}/>
      <Line label="Operating net this season" value={money(game.totals.operatingNet)}/>
      <Line label="Wages per matchday" value={money(home.wages)}/>
      <Line label="Venue costs per matchday" value={money(home.operatingCosts)}/>
      <Line label="Academy payroll per matchday" value={money(academyWages(game))}/>
      <Line label="Projected home / away net" value={`${money(home.net)} / ${money(away.net)}`}/>
      <Line label="14-round net at current levels" value={money(7*(home.net+away.net))}/>
      <Line label="Projected season-end balance" value={money(projectedSeasonEndBalance(game))}/>
      <Line label="Mid-table prize at current division" value={money(prizeMoney(game.division,5))}/>
      {game.summaries.at(-1)?.forcedSale&&<Line label="Last board-forced sale" value={formatPlayerNamesInText(game.summaries.at(-1)!.forcedSale!,nameRecords,duplicateIds)}/>}
      <Note>Venue costs scale with a division-average ground and squad budget. Projection uses current fan demand and a mid-table prize; it excludes transfers, upgrades and any promotion bonus.</Note>
      <Note>Income, wages and prizes scale by division; the wage spread is moderated so mid-table budgets stay predictable.</Note>
    </Panel>
    {game.groundLoans.length>0&&<Panel title="Ground loans">
      {game.groundLoans.map(loan=><View key={loan.id} testID={`ground-loan-${loan.id}`} style={s.separator}>
        <Line label={PROGRESSION[loan.stageIndex]?.label??'Ground build'} value={`${loan.paymentsRemaining} payments left`}/>
        <Line label="Outstanding balance" value={money(loan.remainingBalance)}/>
        <Line label="Annual repayment" value={money(loan.annualPayment)}/>
        <Note>{loan.firstPaymentSeason>game.season
          ?`First repayment is due at the end of season ${loan.firstPaymentSeason}.`
          :`Repayments are due at the end of each season.`}</Note>
      </View>)}
    </Panel>}
    <Panel title="Transaction ledger">
       {!game.ledger.length?<Note>No transactions yet.</Note>:[...game.ledger].reverse().slice(0,80).map((e,i)=><Line key={i} label={`S${e.season} R${e.round} · ${formatPlayerNamesInText(e.description,nameRecords,duplicateIds)}`} value={money(e.amount)}/>)}
      {game.ledger.length>80&&<Note>Showing the latest 80 entries; older records remain in your save.</Note>}
    </Panel>
  </>;
}
export function GroundPanel() {
  const {game,act}=useGame();
  const reduceMotion=useReducedMotion();
  const [sheet,setSheet]=useState<'build'|'loan'|null>(null);
  const [selectedHotspot,setSelectedHotspot]=useState<string|null>(null);
  if(!game)return null;
  const club=ownClub(game);
  const style:GroundStyle=club.groundStyle??'Traditional';
  const stage=Math.min(game.progressIndex+1,5);
  const entry=PROGRESSION[Math.min(game.progressIndex,4)]??PROGRESSION[0]!;
  const next=PROGRESSION[game.progressIndex+1];
  const capacity=stadiumCapacity(game);
  const demand=clubCrowdDemand(game,club);
  const attendance=Math.min(demand,capacity);
  const fullness=capacity?Math.round(attendance/capacity*100):0;
  const nextIndex=game.progressIndex+1;
  const nextCost=progressionCost(nextIndex);
  const requirements=next?stageRequirements(nextIndex):[];
  const hasRequirement=(id:string)=>id==='clubShop'?ownsShop(game):game.facilities.includes(id);
  const missing=requirements.filter(id=>!hasRequirement(id));
  const loan=next?loanEligibility(game,nextIndex):null;
  const buildAvailable=Boolean(next&&game.seasonReviewPending&&game.groundBuildSeason!==game.season
    &&missing.length===0&&game.cash>=0);
  const hotSpots=(GROUND_HOTSPOTS[style]?.[stage]??GROUND_HOTSPOTS[style]?.[1]??[])
    .filter(item=>game.facilities.includes(item.id))
    .filter(item=>item.id!=='clubShop'||!game.facilities.includes('megastore'));
  return <>
    <Animated.View entering={reduceMotion?undefined:FadeInUp.duration(320)}>
      <Panel>
        <View testID="ground-stadium-stage" accessibilityLabel={`${entry.label}, stage ${stage} of 5`}
          style={styles.stadiumPhotoFrame}>
          <Image source={stadiumImage(style,stage)} resizeMode="cover" style={styles.stadiumPhoto}
            accessibilityLabel={`${style} ground, stage ${stage} aerial view`}/>
          <View pointerEvents="none" style={styles.photoShade}/>
          <View style={styles.photoCaption}>
            <Text style={styles.photoKicker}>{style.toLocaleUpperCase('en-GB')} GROUND · STAGE {stage}</Text>
            <Text numberOfLines={1} style={styles.photoName}>{entry.label}</Text>
          </View>
          {hotSpots.map(item=><React.Fragment key={item.id}>
            <Pressable testID={`ground-hotspot-${item.id}`} accessibilityRole="button"
              accessibilityLabel={`${item.label}${selectedHotspot===item.id?', selected':''}`}
              accessibilityState={{selected:selectedHotspot===item.id}}
              onPress={()=>setSelectedHotspot(selectedHotspot===item.id?null:item.id)}
              style={[styles.hotspot,{left:`${item.x}%`,top:`${item.y}%`}]}>
              <View style={styles.hotspotPin}/>
            </Pressable>
            {selectedHotspot===item.id&&<View pointerEvents="none"
              testID={`ground-hotspot-label-${item.id}`}
              style={[styles.hotspotLabelBubble,{left:`${item.x}%`,top:`${Math.max(5,item.y-11)}%`}]}>
              <Text numberOfLines={1} style={styles.hotspotLabel}>{item.label}</Text>
            </View>}
          </React.Fragment>)}
        </View>
        <View style={styles.groundStats}>
          <View style={styles.attendanceNumber}><Text style={styles.attendanceLabel}>EXPECTED CROWD</Text>
            <AnimatedCount value={attendance} format={value=>value.toLocaleString('en-GB')} style={styles.attendanceValue}/></View>
          <View style={styles.capacityNumber}><Text style={styles.attendanceLabel}>CAPACITY</Text>
            <AnimatedCount value={capacity} format={value=>value.toLocaleString('en-GB')} style={styles.capacityValue}/></View>
          <View style={styles.fullnessBadge}><AnimatedCount value={fullness} format={value=>`${value}%`} style={styles.fullnessValue}/>
            <Text style={styles.attendanceLabel}>FULL</Text></View>
        </View>
        <AnimatedProgress progress={Math.min(1,Math.max(0,fullness/100))} color={colors.light.accent}
          trackColor={colors.light.secondary} style={styles.groundFillTrack}/>
        <View style={styles.stageProgressRow}>
          {PROGRESSION.slice(0,5).map((item,index)=><View key={item.id} style={styles.stageMark}>
            <View style={[styles.stageDot,index<=game.progressIndex&&styles.stageDotComplete]}/>
            <Text numberOfLines={1} style={[styles.stageName,index===game.progressIndex&&styles.stageNameCurrent]}>{item.label}</Text>
          </View>)}
        </View>
        <Line label="Ground access" value={`${capacity.toLocaleString('en-GB')} places`}/>
        {next&&<View style={styles.requirementChecklist} testID="ground-next-build-requirements">
          <Text style={styles.requirementTitle}>NEXT BUILD · {next.label}</Text>
          {requirements.map(id=>{
            const ready=hasRequirement(id);
            return <View key={id} style={styles.requirementRow} testID={`ground-requirement-${id}`}>
              <Feather name={ready?'check':'x'} size={compact(15)} color={ready?colors.light.pitch:colors.light.destructive}/>
              <Text style={[styles.requirementText,{color:ready?colors.light.foreground:colors.light.mutedForeground}]}>
                {FACILITIES.find(item=>item.id===id)?.label??id}
              </Text>
            </View>;
          })}
        </View>}
        {next&&<Button title={`Plan summer build · ${money(nextCost)}`}
          secondary id="ground-plan-summer-build" onPress={()=>setSheet('build')}/>}
        {game.groundOpeningSeason===game.season&&!game.groundOpened&&
          <Note>The new ground opens at your first home match this season.</Note>}
        <Note>Tap an amber dot to see its building name.</Note>
      </Panel>
      {game.progressIndex>=5&&<Panel title="Women’s ground" testID="womens-ground-panel">
        <Image source={womensGroundImage(style)} resizeMode="cover" style={styles.womenGroundPhoto}
          accessibilityLabel={`${style} women’s ground aerial view`}/>
        <Line label="Separate capacity" value={`${womenGroundCapacity(game).toLocaleString('en-GB')} seats`}/>
      </Panel>}
    </Animated.View>
    <Modal visible={sheet==='build'} transparent animationType="slide" onRequestClose={()=>setSheet(null)}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close summer build"
          onPress={()=>setSheet(null)}/>
        <Animated.View style={styles.actionSheet}>
          <View style={styles.sheetHandle}/>
          <View style={styles.sheetHeading}>
            <Text style={styles.sheetTitle}>Build in the summer</Text>
            <Pressable testID="ground-build-close" accessibilityRole="button" accessibilityLabel="Close"
              onPress={()=>setSheet(null)} style={styles.sheetClose}><Feather name="x" size={compact(18)} color={colors.light.primary}/></Pressable>
          </View>
          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator>
      {next?<>
        <View style={styles.buildImagePair}>
          <View style={styles.buildImageColumn}>
            <Image source={stadiumImage(style,stage)} resizeMode="cover" style={styles.buildImage}
              accessibilityLabel={`${style} ground, stage ${stage} aerial view`}/>
            <Text style={styles.imageCaption}>NOW · {entry.label}</Text>
          </View>
          <View style={styles.buildImageColumn}>
            <Image source={stadiumImage(style,nextIndex+1)}
              resizeMode="cover" style={styles.buildImage}
              accessibilityLabel={`${style} ground, stage ${nextIndex+1} aerial view`}/>
            <Text style={styles.imageCaption}>AFTER · {next.label}</Text>
          </View>
        </View>
        <Text style={s.text}>{next.effect}</Text>
        <Line label="Build price" value={money(nextCost)}/>
        <Line label="Capacity after opening" value={`${(next.capacity??capacity).toLocaleString('en-GB')} seats`}/>
        {requirements.length>0&&<View style={styles.requirementChecklist}>
          <Text style={styles.requirementTitle}>BUILDING CHECKLIST</Text>
          {requirements.map(id=><View key={id} style={styles.requirementRow} testID={`ground-build-requirement-${id}`}>
            <Feather name={hasRequirement(id)?'check':'x'} size={compact(15)}
              color={hasRequirement(id)?colors.light.pitch:colors.light.destructive}/>
            <Text style={styles.requirementText}>{FACILITIES.find(item=>item.id===id)?.label??id}</Text>
          </View>)}
        </View>}
        {!game.seasonReviewPending&&<Note>Grounds can only be built during the summer break.</Note>}
        {game.groundBuildSeason===game.season&&<Note>This summer’s ground build is already complete.</Note>}
        {game.cash<0&&<Note>The board has frozen development spending until the balance is positive.</Note>}
        <Button title={`Build in full · ${money(nextCost)}`} id="ground-build-full"
          disabled={!buildAvailable||game.cash<nextCost}
          onPress={()=>{if(act(nextGame=>buildGround(nextGame,'full')))setSheet(null);}}/>
        <Button title="See bank loan" secondary id="ground-open-loan"
          disabled={!next} onPress={()=>setSheet('loan')}/>
      </>:<Note>The Cathedral is complete. Your ground is fully developed.</Note>}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
    <Modal visible={sheet==='loan'} transparent animationType="slide" onRequestClose={()=>setSheet(null)}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close bank loan"
          onPress={()=>setSheet(null)}/>
        <Animated.View style={styles.actionSheet}>
          <View style={styles.sheetHandle}/>
          <View style={styles.sheetHeading}>
            <Text style={styles.sheetTitle}>Bank loan</Text>
            <Pressable testID="ground-loan-close" accessibilityRole="button" accessibilityLabel="Close"
              onPress={()=>setSheet(null)} style={styles.sheetClose}><Feather name="x" size={compact(18)} color={colors.light.primary}/></Pressable>
          </View>
          <ScrollView style={styles.sheetScroll} contentContainerStyle={styles.sheetContent} showsVerticalScrollIndicator>
      {next&&loan?<>
        <Text style={s.text}>A five-year ground loan covers half the build price. The other half is paid up front.</Text>
        <Line label="Build price" value={money(nextCost)}/>
        <Line label="Deposit · 50%" value={money(loan.deposit)}/>
        <Line label="Principal · 50%" value={money(loan.principal)}/>
        <Line label="Fixed total interest · 6%" value={money(loan.interest)}/>
        <Line label="Total repayment" value={money(loan.principal+loan.interest)}/>
        <Line label="Annual payment · 5 years" value={money(loan.annualPayment)}/>
        <View style={styles.loanDecision}>
          <Text style={[styles.loanDecisionTitle,{color:loan.approved?colors.light.pitch:colors.light.destructive}]}>
            {loan.approved?'APPROVED':'NOT APPROVED'}</Text>
          <Text style={s.note}>{loan.reason}</Text>
        </View>
        <Button title={`Build with loan · ${money(loan.deposit)} deposit`} id="ground-build-loan"
          disabled={!buildAvailable||!loan.approved}
          onPress={()=>{if(act(nextGame=>buildGround(nextGame,'loan')))setSheet(null);}}/>
        {!game.seasonReviewPending&&<Note>Loan applications are available during the summer break.</Note>}
        {game.groundBuildSeason===game.season&&<Note>This summer’s ground build is already complete.</Note>}
        <Note>Approval uses the new ground’s projected income, last season’s cash result, and the deposit available now.</Note>
      </>:<Note>There is no further ground build to finance.</Note>}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  </>;
}

export function FacilitiesPanel() {
  const {game,act}=useGame();
  const reduceMotion=useReducedMotion();
  if(!game)return null;
  return <Animated.View entering={reduceMotion?undefined:FadeInUp.duration(320)}><Panel>
      <Line label="Club shop" value={ownsShop(game)?`Level ${game.shopLevel} · open`:'Not built'}/>
      <Note>Build facilities independently of the ground. Each facility can be owned once.</Note>
      {FACILITIES.map((facility,index)=>{
        const built=facility.id==='clubShop'?ownsShop(game):game.facilities.includes(facility.id);
        const cathedralOnly=facility.id==='indoorTraining'||facility.id==='clubMuseum';
        const unlocked=!cathedralOnly||game.progressIndex>=4;
        const cost=facility.cost??0;
        return <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(Math.min(index*24,180)).duration(300)}
          style={s.separator} key={facility.id} testID={`facility-row-${facility.id}`}>
          <Text style={[s.text,{fontWeight:'700'}]}>{facility.label}</Text>
          <Note>{facility.effect}</Note>
          <Line label="Status / cost" value={built?'Built':!unlocked?'Locked · The Cathedral':money(cost)}/>
          {!built&&unlocked&&<Button title={`Build ${facility.label}`} id={`facility-build-${facility.id}`}
            disabled={game.cash<0||game.cash<cost}
            onPress={()=>act(nextGame=>{buildFacility(nextGame,facility.id);})}/>}
        </Animated.View>;
      })}
      {game.cash<0&&<Note>The board has frozen facility spending until the balance is positive.</Note>}
  </Panel></Animated.View>;
}

type GroundHotspot={id:string;label:string;x:number;y:number};
const hotspotSet:Record<number,GroundHotspot[]>={
  1:[{id:'trainingPitch',label:'Training ground',x:75,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55}],
  2:[{id:'trainingPitch',label:'Training ground',x:76,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55},{id:'clubOffices',label:'Offices',x:78,y:56},{id:'medical',label:'Medical',x:24,y:32},{id:'scouting',label:'Scouting',x:48,y:58}],
  3:[{id:'trainingPitch',label:'Training ground',x:76,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55},{id:'clubOffices',label:'Offices',x:78,y:56},{id:'medical',label:'Medical',x:24,y:32},{id:'scouting',label:'Scouting',x:48,y:58},{id:'playerLodge',label:'Player lodge',x:32,y:25}],
  4:[{id:'trainingPitch',label:'Training ground',x:76,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55},{id:'clubOffices',label:'Offices',x:78,y:56},{id:'medical',label:'Medical',x:24,y:32},{id:'scouting',label:'Scouting',x:48,y:58},{id:'playerLodge',label:'Player lodge',x:32,y:25}],
  5:[{id:'trainingPitch',label:'Training ground',x:76,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55},{id:'clubOffices',label:'Offices',x:78,y:56},{id:'medical',label:'Medical',x:24,y:32},{id:'scouting',label:'Scouting',x:48,y:58},{id:'playerLodge',label:'Player lodge',x:32,y:25},{id:'indoorTraining',label:'Indoor hall',x:82,y:25},{id:'clubMuseum',label:'Club museum',x:26,y:49},{id:'megastore',label:'Megastore',x:18,y:55}],
  6:[{id:'trainingPitch',label:'Training ground',x:76,y:20},{id:'academy',label:'Youth academy',x:77,y:42},{id:'clubShop',label:'Club shop',x:18,y:55},{id:'clubOffices',label:'Offices',x:78,y:56},{id:'medical',label:'Medical',x:24,y:32},{id:'scouting',label:'Scouting',x:48,y:58},{id:'playerLodge',label:'Player lodge',x:32,y:25},{id:'indoorTraining',label:'Indoor hall',x:82,y:25},{id:'clubMuseum',label:'Club museum',x:26,y:49},{id:'megastore',label:'Megastore',x:18,y:55}],
};
const hotspotOffsets:Record<GroundStyle,{x:number;y:number}>={
  Traditional:{x:0,y:0},Industrial:{x:3,y:-2},Modern:{x:-2,y:3},Coastal:{x:2,y:2},
  Parkland:{x:-4,y:-1},City:{x:4,y:1},Hills:{x:-3,y:2},
};
const GROUND_HOTSPOTS=Object.fromEntries(Object.entries(hotspotOffsets).map(([style,offset])=>[
  style,Object.fromEntries(Object.entries(hotspotSet).map(([stage,items])=>[
    Number(stage),items.map(item=>({...item,x:Math.max(8,Math.min(92,item.x+offset.x)),
      y:Math.max(8,Math.min(58,item.y+offset.y))})),
  ])),
])) as Record<GroundStyle,Record<number,GroundHotspot[]>>;
const styles=StyleSheet.create({
  groundHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:compact(8),
    padding:compact(12),backgroundColor:colors.light.primary,borderTopLeftRadius:compact(16),
    borderTopRightRadius:compact(16),marginBottom:-compact(5)},
  groundHeaderCopy:{flex:1,minWidth:0,gap:compact(2)},
  groundHeaderKicker:{fontSize:compact(9),fontWeight:'800',letterSpacing:.8,color:colors.light.yellow},
  groundHeaderTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(24),color:'#ffffff'},
  groundHeaderCash:{fontSize:compact(13),fontWeight:'800',color:'#ffffff',fontVariant:['tabular-nums']},
  groundTabs:{flexDirection:'row',gap:compact(3),padding:compact(4),backgroundColor:colors.light.primary,
    borderBottomLeftRadius:compact(14),borderBottomRightRadius:compact(14),marginBottom:compact(3)},
  groundTab:{minHeight:44,flex:1,minWidth:44,paddingHorizontal:compact(3),alignItems:'center',justifyContent:'center',borderRadius:compact(9)},
  groundTabSelected:{backgroundColor:colors.light.accent,borderWidth:1,borderColor:colors.light.accent},
  groundTabText:{fontSize:compact(10),fontWeight:'700',color:'#e5eaf2',textAlign:'center'},
  groundTabTextSelected:{color:colors.light.primary},
  requirementChecklist:{padding:compact(9),borderRadius:compact(10),backgroundColor:colors.light.secondary,gap:compact(5)},
  requirementTitle:{fontSize:compact(9),fontWeight:'800',letterSpacing:.8,color:colors.light.mutedForeground},
  requirementRow:{minHeight:compact(25),flexDirection:'row',alignItems:'center',gap:compact(7)},
  requirementText:{fontSize:compact(11),fontWeight:'600',color:colors.light.foreground},
  stadiumPhotoFrame:{height:compact(242),minHeight:210,borderRadius:compact(13),overflow:'hidden',position:'relative',backgroundColor:colors.light.primary},
  stadiumPhoto:{position:'absolute',top:0,right:0,bottom:0,left:0,width:'100%',height:'100%'},
  photoShade:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(12,24,45,.18)'},
  photoCaption:{position:'absolute',left:compact(12),right:compact(12),bottom:compact(12),gap:compact(2)},
  photoKicker:{fontSize:compact(9),fontWeight:'800',letterSpacing:1.1,color:'#f4d58a'},
  photoName:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(22),fontWeight:'600',color:'#ffffff',textShadowColor:'rgba(0,0,0,.45)',textShadowRadius:4},
  hotspot:{position:'absolute',width:44,height:44,marginLeft:-22,marginTop:-22,alignItems:'center',justifyContent:'center'},
  hotspotPin:{width:compact(8),height:compact(8),borderRadius:compact(5),backgroundColor:colors.light.accent,borderWidth:1,borderColor:'#fff'},
  hotspotLabelBubble:{position:'absolute',maxWidth:'80%',transform:[{translateX:-50}],paddingHorizontal:compact(7),paddingVertical:compact(3),borderRadius:compact(7),backgroundColor:colors.light.primary,zIndex:2},
  hotspotLabel:{fontSize:compact(10),fontWeight:'700',color:'#ffffff'},
  groundStats:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:compact(6),paddingTop:compact(4)},
  attendanceNumber:{flex:1},
  attendanceValue:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(23),color:colors.light.primary},
  attendanceLabel:{fontSize:compact(9),fontWeight:'800',letterSpacing:.8,color:colors.light.mutedForeground},
  capacityNumber:{flex:1,borderLeftWidth:1,borderColor:colors.light.border,paddingLeft:compact(10)},
  capacityValue:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(20),color:colors.light.foreground},
  fullnessBadge:{width:compact(52),height:compact(48),alignItems:'center',justifyContent:'center',borderRadius:compact(10),backgroundColor:colors.light.secondary},
  fullnessValue:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(17),color:colors.light.primary},
  groundFillTrack:{height:compact(5)},
  stageProgressRow:{flexDirection:'row',justifyContent:'space-between',gap:compact(3),paddingTop:compact(4)},
  stageMark:{flex:1,minWidth:0,alignItems:'center',gap:compact(3)},
  stageDot:{width:compact(8),height:compact(8),borderRadius:compact(5),backgroundColor:colors.light.border},
  stageDotComplete:{backgroundColor:colors.light.accent},
  stageName:{width:'100%',fontSize:compact(8),color:colors.light.mutedForeground,textAlign:'center'},
  stageNameCurrent:{fontWeight:'800',color:colors.light.primary},
  womenGroundPhoto:{width:'100%',height:compact(170),borderRadius:compact(10),backgroundColor:colors.light.secondary},
  buildImagePair:{flexDirection:'row',gap:compact(6)},
  buildImageColumn:{flex:1,minWidth:0,gap:compact(4)},
  buildImage:{width:'100%',height:compact(102),borderRadius:compact(9),backgroundColor:colors.light.secondary},
  imageCaption:{fontSize:compact(8),fontWeight:'800',letterSpacing:.5,color:colors.light.mutedForeground},
  loanDecision:{padding:compact(10),borderRadius:compact(10),backgroundColor:colors.light.secondary,gap:compact(3)},
  loanDecisionTitle:{fontSize:compact(10),fontWeight:'800',letterSpacing:.8},
  sheetBackdrop:{flex:1,justifyContent:'flex-end',backgroundColor:'rgba(8,17,34,.56)'},
  actionSheet:{maxHeight:'88%',backgroundColor:colors.light.background,borderTopLeftRadius:compact(22),
    borderTopRightRadius:compact(22),paddingTop:compact(8),paddingHorizontal:compact(14),paddingBottom:compact(10)},
  sheetHandle:{alignSelf:'center',width:compact(42),height:compact(4),borderRadius:compact(4),
    backgroundColor:colors.light.border,marginBottom:compact(8)},
  sheetHeading:{minHeight:compact(48),flexDirection:'row',alignItems:'center',justifyContent:'space-between',
    gap:compact(8),paddingBottom:compact(6)},
  sheetTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(21),color:colors.light.foreground},
  sheetClose:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:compact(12),
    backgroundColor:colors.light.secondary},
  sheetScroll:{flexGrow:0},
  sheetContent:{gap:compact(7),paddingBottom:compact(12)},
  nextMatchTeams:{width:'100%',flexDirection:'row',flexWrap:'nowrap',alignItems:'center',gap:colors.space[1]},
  matchStage:{position:'relative',overflow:'hidden',minHeight:compact(260),borderRadius:compact(16),padding:compact(14),alignItems:'center',justifyContent:'flex-start'},
  matchStageAway:{position:'absolute',top:0,right:0,bottom:0,width:'52%',opacity:.88},
  matchEyebrow:{fontSize:compact(10),fontWeight:'700',letterSpacing:1,color:'#f8f7f3',marginTop:compact(4)},
  matchTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(24),color:'#ffffff',marginTop:compact(2)},
  matchTeams:{flex:1,width:'100%',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:compact(6)},
  matchTeam:{flex:1,minWidth:0,alignItems:'center',justifyContent:'flex-end',gap:compact(4)},
  matchKit:{width:'100%',height:compact(150)},
  matchTeamNameRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:compact(4),maxWidth:'100%'},
  matchTeamName:{flexShrink:1,fontSize:compact(12),fontWeight:'700',color:'#ffffff'},
  matchForm:{fontSize:compact(10),fontWeight:'700',color:'rgba(255,255,255,.8)'},
  vsBadge:{position:'absolute',left:'50%',top:'44%',marginLeft:-compact(24),width:compact(48),height:compact(48),borderRadius:compact(24),backgroundColor:colors.light.accent,alignItems:'center',justifyContent:'center'},
  vsBadgeText:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(17),color:colors.light.primary},
  comparisonCard:{marginTop:-compact(14),zIndex:1,backgroundColor:colors.light.card,borderWidth:1,borderColor:colors.light.border,borderRadius:compact(16),paddingHorizontal:compact(12),paddingVertical:compact(6)},
  compareLine:{minHeight:compact(34),flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.light.border},
  compareSide:{width:'30%',fontSize:compact(12),fontWeight:'700',color:colors.light.foreground},
  compareCenter:{flex:1,textAlign:'center',fontSize:compact(11),color:colors.light.mutedForeground},
  atmosphereHead:{flexDirection:'row',justifyContent:'space-between',paddingTop:compact(8),paddingBottom:compact(4)},
  atmosphereLabel:{fontSize:compact(11),fontWeight:'600',color:colors.light.mutedForeground},
  atmosphereValue:{fontSize:compact(11),fontWeight:'700',color:colors.light.yellow},
  atmosphereTrack:{height:compact(7),borderRadius:compact(8),backgroundColor:colors.light.secondary,overflow:'hidden'},
  atmosphereFill:{height:'100%',backgroundColor:colors.light.accent,borderRadius:compact(8)},
  keyPlayers:{flexDirection:'row',gap:compact(8)},
  keyPlayer:{flex:1,minWidth:0,paddingVertical:compact(6)},
  keyPlayerAway:{alignItems:'flex-end',borderLeftWidth:1,borderColor:colors.light.border,paddingLeft:compact(8)},
  keyLabel:{fontSize:compact(9),fontWeight:'700',letterSpacing:.7,color:colors.light.mutedForeground},
  keyName:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(16),color:colors.light.foreground},
  keyMeta:{fontSize:compact(11),color:colors.light.mutedForeground},
  nextMatchTeam:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:colors.space[1]},
  nextMatchTeamAway:{flexDirection:'row-reverse'},
  nextMatchTeamName:{flex:1,minWidth:0,flexShrink:1,fontSize:colors.text.sm,fontWeight:'700',
    color:colors.light.foreground},
  nextMatchAwayName:{textAlign:'right'},
  nextMatchVs:{flexShrink:0,fontSize:colors.text.xs,color:colors.light.mutedForeground},
  nextMatchKits:{width:'100%',height:compact(78),flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  nextMatchKit:{width:'46%',height:compact(72),alignItems:'center',justifyContent:'center'},
  nextMatchKitAway:{flexDirection:'row-reverse'},
  derbyLabel:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:.6,color:colors.light.primary},
  placeholder:{minHeight:compact(126),padding:colors.space[3],backgroundColor:colors.light.placeholder,alignItems:'flex-start',justifyContent:'center',borderRadius:colors.radius},
  placeholderTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(22),color:colors.light.foreground},
  placeholderDetail:{fontSize:colors.text.sm,fontWeight:'600',color:colors.light.mutedForeground},
  placeholderProgress:{marginTop:compact(10)},
  clubDashboard:{gap:compact(10),marginBottom:compact(4)},
  groundHero:{minHeight:compact(138),overflow:'hidden',justifyContent:'center',borderRadius:compact(16),backgroundColor:colors.light.placeholder},
  groundHeroCopy:{padding:colors.space[3],gap:compact(3)},
  groundKicker:{fontSize:compact(9),fontWeight:'700',letterSpacing:.8,color:colors.light.mutedForeground},
  groundTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(23),color:colors.light.foreground},
  groundStage:{fontSize:compact(11),fontWeight:'600',color:colors.light.mutedForeground},
  groundProgress:{marginTop:compact(7),height:compact(7),borderRadius:compact(8)},
  nextBuildCard:{padding:compact(12),borderRadius:compact(16),borderWidth:1,borderColor:colors.light.border,backgroundColor:colors.light.card,gap:compact(6)},
  nextBuildHead:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:compact(5)},
  nextBuildTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(16),color:colors.light.foreground},
  nextBuildCost:{fontSize:compact(14),fontWeight:'800',color:colors.light.foreground,fontVariant:['tabular-nums']},
  nextBuildEffect:{fontSize:compact(12),lineHeight:compact(16),color:colors.light.mutedForeground},
  buildAction:{minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:compact(12),backgroundColor:colors.light.primary},
  buildActionText:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(14),color:colors.light.primaryForeground},
  clubTileGrid:{flexDirection:'row',flexWrap:'wrap',gap:compact(8)},
  clubTileWrap:{width:'48.5%'},
  clubTile:{width:'100%',minHeight:compact(106),padding:compact(10),borderRadius:compact(16),borderWidth:1,borderColor:colors.light.border,backgroundColor:colors.light.card},
  clubTileIcon:{width:compact(30),height:compact(30),alignItems:'center',justifyContent:'center',borderRadius:compact(10),backgroundColor:colors.light.primary},
  clubTileLabel:{fontSize:compact(11),color:colors.light.mutedForeground,marginTop:compact(5)},
  clubTileValue:{fontSize:compact(17),fontWeight:'800',color:colors.light.foreground,fontVariant:['tabular-nums']},
  clubTileNote:{fontSize:compact(10),color:colors.light.mutedForeground},
  availabilityLink:{minHeight:44,justifyContent:'center',paddingVertical:colors.space[1]},
  availabilityText:{fontSize:colors.text.sm,fontWeight:'600',color:colors.light.destructive},
  contractExpiryLink:{minHeight:44,justifyContent:'center',paddingVertical:colors.space[1]},
  contractExpiryText:{fontSize:colors.text.sm,fontWeight:'700',color:colors.light.primary},
  leagueRow:{minHeight:44,justifyContent:'center',borderBottomWidth:1,borderColor:colors.light.border,paddingVertical:colors.space[1]},
});

function CompareLine({label,left,right}:{label:string;left:string;right:string}) {
  return <View style={styles.compareLine}><Text style={styles.compareSide}>{left}</Text>
    <Text style={styles.compareCenter}>{label}</Text><Text style={[styles.compareSide,{textAlign:'right'}]}>{right}</Text></View>;
}
