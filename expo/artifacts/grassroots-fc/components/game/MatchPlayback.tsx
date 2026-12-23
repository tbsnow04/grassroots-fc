import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import colors, { compact } from '@/constants/colors';
import { chanceBuildUpLines } from '@/game/commentary';
import {
  getLastPlaybackSpeed, getPlaybackSummary, liveScore, playerEventMarkers,
  newestPlaybackEvents, playbackClockStep, playbackSchedule, rememberPlaybackSpeed, skipPlaybackToFullTime, skipPlaybackToHalfTime,
} from '@/game/playback';
import type { Club, GameState, HalfTimeChoices, MatchEvent, MatchResult, PendingRoundState, Player, PlayerMatchStats } from '@/game/types';
import type { PlaybackSpeed } from '@/game/playback';
import { Button, Line, Note, s } from './UI';
import { AppText as Text } from './AppText';
import { HalfTimePanel } from './HalfTimePanel';
import { MatchStatistics, MatchTimeline as TimelineView } from './MatchPlaybackTimeline';
import { ClubBadge } from './ClubBadge';
import { clubTheme } from './clubTheme';
import {
  duplicateSurnamePlayerIds, formatPlayerName, formatPlayerNamesInText, playerBadgePrefix,
} from './playerBadges';

type Phase='advance'|'halftime'|'build'|'reveal'|'fulltime';
const c=colors.light;

const momentLabel=(event:MatchEvent)=>{
  if(event.type==='goal')return 'GOAL';
  if(event.type==='yellow')return 'YELLOW CARD';
  if(event.type==='red')return 'RED CARD';
  if(event.type==='injury')return 'INJURY REPORT';
  if(event.type==='save')return 'SAVE';
  if(event.type==='wide')return 'SHOT WIDE';
  if(event.type==='blocked')return 'SHOT BLOCKED';
  return 'SUBSTITUTION';
};

function playerName(players:Player[],id:number|undefined,duplicateIds:ReadonlySet<number>):string {
  if(id===undefined)return '';
  const player=players.find(item=>item.id===id);
  return player?formatPlayerName(player,duplicateIds):`Player ${id}`;
}

function ToneEvent({event,homePlayers,awayPlayers,homeDuplicateIds,awayDuplicateIds,allDuplicateIds,homeClubId,highlightColor}:{
  event:MatchEvent;homePlayers:Player[];awayPlayers:Player[];homeClubId:string;
  homeDuplicateIds:ReadonlySet<number>;awayDuplicateIds:ReadonlySet<number>;allDuplicateIds:ReadonlySet<number>;
  highlightColor:string;
}) {
  const tone=event.type==='goal'?styles.goal:event.type==='yellow'?styles.yellowCard:event.type==='red'?styles.card:
    event.type==='injury'?styles.injury:event.type==='save'?styles.save:styles.neutralMoment;
  return <View accessibilityLiveRegion="polite" style={[styles.eventCard,tone,{borderLeftColor:highlightColor}]}>
    <View style={styles.eventHeader}>
      <Text style={styles.eventTitle}>{momentLabel(event)}</Text>
      <Text style={styles.eventMinute}>{event.minute}′</Text>
    </View>
    <Text style={styles.eventText}>{formatPlayerNamesInText(event.text,[...homePlayers,...awayPlayers],allDuplicateIds)}</Text>
    {event.chance?.goalkeeperId!==undefined&&event.type==='save'&&
      <Note>Saved by {playerName(
        event.clubId===homeClubId?awayPlayers:homePlayers,event.chance.goalkeeperId,
        event.clubId===homeClubId?awayDuplicateIds:homeDuplicateIds,
      )}.</Note>}
  </View>;
}

function eventColor(event:MatchEvent,game:GameState):string {
  if(event.type==='yellow')return c.yellow;
  if(event.type==='red'||event.type==='injury')return c.destructive;
  if(event.type==='save')return c.primary;
  const club=game.clubs.find(item=>item.id===event.clubId);
  return clubTheme(club).primary;
}

function MatchScoreHeader({homeClub,awayClub,homeGoals,awayGoals,kicker,clock,scoreTestID,clockTestID}:{
  homeClub:Club;awayClub:Club;homeGoals:number;awayGoals:number;kicker:string;clock?:string;
  scoreTestID?:string;clockTestID?:string;
}) {
  const homeTheme=clubTheme(homeClub),awayTheme=clubTheme(awayClub);
  return <View testID="match-score-header" style={[styles.matchScoreHeader,{backgroundColor:homeTheme.primary}]}>
    <View style={styles.scoreHeaderTop}>
      <Text style={[styles.kicker,{color:homeTheme.accent}]}>{kicker}</Text>
      {!!clock&&<Text testID={clockTestID} accessibilityLabel={clock.includes('HT')?'Half-time at 45 minutes':`Match clock ${clock}`}
        style={[styles.clock,{color:homeTheme.onPrimary}]}>{clock}</Text>}
    </View>
    <View style={styles.scoreHeaderTeams}>
      <View style={styles.scoreHeaderTeam}>
        <ClubBadge club={homeClub} size={40}/>
        <Text numberOfLines={2} style={[styles.scoreHeaderName,{color:homeTheme.onPrimary}]}>{homeClub.name}</Text>
      </View>
      <Text testID={scoreTestID} style={[styles.score,{color:homeTheme.accent}]}>
        {homeGoals} – {awayGoals}
      </Text>
      <View style={styles.scoreHeaderTeam}>
        <ClubBadge club={awayClub} size={40}/>
        <Text numberOfLines={2} style={[styles.scoreHeaderName,{color:homeTheme.onPrimary}]}>{awayClub.name}</Text>
      </View>
    </View>
    <View style={[styles.awayAccent,{backgroundColor:awayTheme.accent}]}/>
  </View>;
}

function PlayerRatings({stats,players,title,match,clubId,duplicateIds,onOpenPlayer}:{
  stats:PlayerMatchStats[];players:Player[];title:string;match:MatchResult;clubId:string;
  duplicateIds:ReadonlySet<number>;onOpenPlayer?:(id:number)=>void;
}) {
  return <View testID="player-rating-group" style={styles.ratingGroup}>
    <Text style={s.heading}>{title}</Text>
    {stats.map(stat=>{
      const player=players.find(item=>item.id===stat.playerId);
      const markers=playerEventMarkers(match,clubId,stat.playerId);
      const name=player?formatPlayerName(player,duplicateIds):formatPlayerNamesInText(`${playerBadgePrefix({
        academyGraduate:stat.academyGraduate,wonderkidGem:stat.wonderkidGem,
        wonderkidDiscovered:stat.wonderkidDiscovered,
      })}${stat.playerName??`Player ${stat.playerId}`}`,players,duplicateIds);
      return <Line key={stat.playerId}
        label={`${name}${markers.length?` ${markers.join(' ')}`:''}`}
        value={stat.rating.toFixed(1)} onPress={player&&onOpenPlayer?()=>onOpenPlayer(player.id):undefined}/>;
    })}
  </View>;
}

export function MatchPlayback({
  game,match,pendingRound,onClose,startAtFullTime=false,initialHalfTime=false,onHalfTimeReached,onContinueHalfTime,onOpenPlayer,
}:{
  game:GameState;match:MatchResult;pendingRound:PendingRoundState|null;onClose:()=>void;
  startAtFullTime?:boolean;initialHalfTime?:boolean;onHalfTimeReached:()=>void;
  onContinueHalfTime:(choices:HalfTimeChoices)=>MatchResult|null;
  onOpenPlayer?:(id:number)=>void;
}) {
  const [speed,setSpeed]=useState<PlaybackSpeed>(()=>getLastPlaybackSpeed());
  const [completedMatch,setCompletedMatch]=useState<MatchResult|null>(null);
  const playbackMatch=completedMatch??match;
  const [clock,setClock]=useState(startAtFullTime?90:initialHalfTime?45:0);
  const [phase,setPhase]=useState<Phase>(startAtFullTime?'fulltime':initialHalfTime?'halftime':'advance');
  const [eventIndex,setEventIndex]=useState(startAtFullTime||initialHalfTime?match.events.length:0);
  const [buildStep,setBuildStep]=useState(0);
  const timer=React.useRef<{key:string;remainingMs:number;startedAt:number;speed:PlaybackSpeed}|null>(null);
  const halftimeShown=React.useRef(startAtFullTime||initialHalfTime);
  const homeClub=game.clubs.find(club=>club.id===playbackMatch.homeId)!;
  const awayClub=game.clubs.find(club=>club.id===playbackMatch.awayId)!;
  const playerClub=game.clubs.find(club=>club.id===game.ownClubId)!;
  const isDerby=playerClub.rivalId===homeClub.id||playerClub.rivalId===awayClub.id;
  const homePlayers=homeClub.squad,awayPlayers=awayClub.squad;
  const homeDuplicateIds=useMemo(()=>duplicateSurnamePlayerIds(homePlayers),[homePlayers]);
  const awayDuplicateIds=useMemo(()=>duplicateSurnamePlayerIds(awayPlayers),[awayPlayers]);
  const allDuplicateIds=useMemo(()=>new Set([...homeDuplicateIds,...awayDuplicateIds]),[awayDuplicateIds,homeDuplicateIds]);
  const schedule=useMemo(()=>playbackSchedule(playbackMatch.events),[playbackMatch]);
  const summary=useMemo(()=>getPlaybackSummary(playbackMatch),[playbackMatch]);
  const currentEvent=phase==='reveal'?playbackMatch.events[eventIndex]:null;
  const previousEvent=eventIndex>0?playbackMatch.events[eventIndex-1]:null;
  const buildupEvent=phase==='build'?playbackMatch.events[eventIndex]:null;
  const buildupLines=useMemo(()=>buildupEvent?
    chanceBuildUpLines(buildupEvent,playbackMatch.homeId,homePlayers,awayPlayers,eventIndex):[],
  [awayPlayers,buildupEvent,eventIndex,homePlayers,playbackMatch.homeId]);
  const visibleEventCount=Math.min(playbackMatch.events.length,eventIndex+(phase==='reveal'?1:0));
  const visibleEvents=playbackMatch.events.slice(0,visibleEventCount);
  const score=liveScore(playbackMatch.events,playbackMatch.homeId,visibleEventCount);
  useEffect(()=>{
    if(phase==='fulltime'||phase==='halftime')return;
    let timeout:ReturnType<typeof setTimeout>;
    let finishStep=()=>{};
    const key=`${phase}:${clock}:${eventIndex}:${buildStep}`;
    let durationMs=0;
    if(phase==='advance') {
      const event=playbackMatch.events[eventIndex];
      const endMinute=pendingRound?45:90;
      const targetMinute=event?.minute??endMinute;
      const showHalfTime=Boolean(pendingRound)&&!halftimeShown.current&&clock>=45&&(!event||event.minute>45);
      if(showHalfTime) {
        durationMs=0;
        finishStep=()=>{halftimeShown.current=true;setPhase('halftime');onHalfTimeReached();};
      } else if(event&&event.minute<=clock) {
        durationMs=0;
        finishStep=()=>{
          if(schedule.events[eventIndex]?.buildStepMs.length) {
            setBuildStep(0);setPhase('build');
          } else setPhase('reveal');
        };
      } else if(!event&&clock>=endMinute) {
        durationMs=0;
        finishStep=()=>{
          if(pendingRound&&!halftimeShown.current) {
            halftimeShown.current=true;setPhase('halftime');onHalfTimeReached();
          } else setPhase('fulltime');
        };
      } else {
        const nextMinute=Math.min(playbackClockStep(clock,targetMinute),endMinute);
        durationMs=schedule.quietTimeMs/90;
        finishStep=()=>{
          setClock(nextMinute);
          if(event&&nextMinute>=targetMinute) {
            if(schedule.events[eventIndex]?.buildStepMs.length) {
              setBuildStep(0);setPhase('build');
            } else setPhase('reveal');
          } else if(nextMinute===45&&!halftimeShown.current) {
            halftimeShown.current=true;setPhase('halftime');onHalfTimeReached();
          } else if(nextMinute>=90&&!event)setPhase('fulltime');
          else setPhase('advance');
        };
      }
    } else if(phase==='build') {
      const steps=schedule.events[eventIndex]?.buildStepMs??[];
      durationMs=steps[buildStep]??0;
      finishStep=()=>{
        if(buildStep+1<steps.length)setBuildStep(buildStep+1);
        else setPhase('reveal');
      };
    } else {
      durationMs=schedule.events[eventIndex]?.revealMs??0;
      finishStep=()=>{
        const next=eventIndex+1;
        setBuildStep(0);
        setEventIndex(next);
        setPhase(next>=match.events.length&&clock>=90?'fulltime':'advance');
      };
    }
    const previous=timer.current;
    const remainingMs=previous?.key===key
      ?Math.max(0,previous.remainingMs-(Date.now()-previous.startedAt)*previous.speed)
      :durationMs;
    const startedAt=Date.now();
    timer.current={key,remainingMs,startedAt,speed};
    timeout=setTimeout(()=>{
      timer.current={key,remainingMs:0,startedAt:Date.now(),speed:1};
      finishStep();
    },remainingMs/speed);
    return ()=>{
      clearTimeout(timeout);
      if(timer.current?.key===key) {
        timer.current={key,remainingMs:Math.max(0,remainingMs-(Date.now()-startedAt)*speed),startedAt:Date.now(),speed:1};
      }
    };
  },[buildStep,clock,eventIndex,onHalfTimeReached,phase,pendingRound,playbackMatch,schedule,speed]);

  const returnToClub=()=>onClose();
  const changeSpeed=(next:PlaybackSpeed)=>{rememberPlaybackSpeed(next);setSpeed(next);};
  const skip=()=>{
    if(pendingRound) {
      const end=skipPlaybackToHalfTime(playbackMatch.events.length);
      halftimeShown.current=true;
      setClock(end.minute);setEventIndex(end.eventIndex);setPhase(end.phase);onHalfTimeReached();
      return;
    }
    const end=skipPlaybackToFullTime(playbackMatch.events.length);
    halftimeShown.current=true;
    setClock(end.minute);setEventIndex(end.eventIndex);setPhase(end.phase);
  };
  const continueAtHalfTime=(choices:HalfTimeChoices)=>{
    const firstHalfEvents=playbackMatch.events.length;
    const completed=onContinueHalfTime(choices);
    if(!completed)return;
    setCompletedMatch(completed);
    halftimeShown.current=true;
    setEventIndex(firstHalfEvents);
    setClock(45);
    setPhase('advance');
  };

  return <View style={styles.screen}>
    {phase==='halftime'&&pendingRound
      ?<HalfTimePanel game={game} match={playbackMatch} pending={pendingRound} onContinue={continueAtHalfTime}/>
      :phase!=='fulltime'?<>
      <MatchScoreHeader homeClub={homeClub} awayClub={awayClub} homeGoals={score.homeGoals} awayGoals={score.awayGoals}
        kicker={`${isDerby?`${playerClub.derbyName??'LOCAL DERBY'} · DERBY`:'MATCHDAY'} · ${playbackMatch.homeId===game.ownClubId?'HOME':'AWAY'}`}
        clock={phase==='halftime'?'HT · 45′':`${clock}′`} scoreTestID="live-score" clockTestID="playback-clock"/>
      <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${Math.min(100,clock/90*100)}%`}]}/></View>
      <View style={styles.liveArea}>
        {buildupEvent&&<View style={styles.buildup}>
          <Text style={styles.buildupLabel}>CHANCE · STEP {buildStep+1} OF {buildupLines.length}</Text>
           <Text accessibilityLiveRegion="polite" style={styles.buildupText}>
              {formatPlayerNamesInText(buildupLines[buildStep]??'',[...homePlayers,...awayPlayers],allDuplicateIds)}
           </Text>
        </View>}
         {currentEvent&&<ToneEvent event={currentEvent} homePlayers={homePlayers} awayPlayers={awayPlayers}
            homeDuplicateIds={homeDuplicateIds} awayDuplicateIds={awayDuplicateIds} allDuplicateIds={allDuplicateIds}
            homeClubId={playbackMatch.homeId} highlightColor={eventColor(currentEvent,game)}/>}
          {!currentEvent&&!buildupEvent&&previousEvent&&<ToneEvent event={previousEvent} homePlayers={homePlayers} awayPlayers={awayPlayers}
            homeDuplicateIds={homeDuplicateIds} awayDuplicateIds={awayDuplicateIds} allDuplicateIds={allDuplicateIds}
            homeClubId={playbackMatch.homeId} highlightColor={eventColor(previousEvent,game)}/>}
        {!currentEvent&&!buildupEvent&&!previousEvent&&<Text style={styles.waiting}>The teams are settling into the match.</Text>}
        <View style={styles.liveEventLog}>
           <Text style={s.heading}>Match feed · {visibleEvents.length}</Text>
          <ScrollView style={styles.liveEventScroll} contentContainerStyle={styles.liveEventContent} scrollEnabled={visibleEvents.length>3}>
              {visibleEvents.length?newestPlaybackEvents(visibleEvents).map((event,index)=>{
                const accent=eventColor(event,game);
                const background=event.type==='goal'?'#fff5df':event.type==='yellow'?'#fff8dc'
                  :event.type==='red'||event.type==='injury'?'#fff0ee':'#ffffff';
                return <View testID="live-event-item" key={`${event.minute}-${index}`}
                  style={[styles.liveEventItem,{borderLeftColor:accent,backgroundColor:background}]}>
                  <Text style={[styles.liveEventLabel,{color:accent}]}>{event.minute}′ · {momentLabel(event)}</Text>
                  <Text style={styles.liveEventText}>{formatPlayerNamesInText(event.text,[...homePlayers,...awayPlayers],allDuplicateIds)}</Text>
                </View>;
              }):<Note>Match events will appear here.</Note>}
          </ScrollView>
        </View>
      </View>
      <View style={styles.controls}>
        <View style={styles.speedControls}>
          <Button title="1×" secondary={speed!==1} id="playback-speed-1" onPress={()=>changeSpeed(1)}/>
          <Button title="2×" secondary={speed!==2} id="playback-speed-2" onPress={()=>changeSpeed(2)}/>
        </View>
        <Button title={pendingRound?'Skip to half-time':'Skip to full time'} secondary id="skip-playback" onPress={skip}/>
      </View>
    </>:<>
      <ScrollView testID="match-summary-scroll" style={styles.summaryScroll} contentContainerStyle={styles.summaryContent}>
        <MatchScoreHeader homeClub={homeClub} awayClub={awayClub} homeGoals={playbackMatch.homeGoals} awayGoals={playbackMatch.awayGoals}
          kicker="FULL TIME" clock="FT · 90′" scoreTestID="final-score"/>
        <TimelineView match={playbackMatch} homePlayers={homePlayers} awayPlayers={awayPlayers}
          homeColor={clubTheme(homeClub).primary} awayColor={clubTheme(awayClub).primary}/>
        {playbackMatch.events.some(event=>event.type==='injury'&&event.clubId===game.ownClubId)&&
          <View testID="post-match-injury-notices" style={styles.summaryBlock}>
            <Text style={s.heading}>Injury update</Text>
            {playbackMatch.events.filter(event=>event.type==='injury'&&event.clubId===game.ownClubId).map((event,index)=>
              <Text key={`${event.playerId}-${event.minute}-${index}`} style={s.text}>
                {formatPlayerNamesInText(event.text,[...homePlayers,...awayPlayers],allDuplicateIds)}
              </Text>
            )}
          </View>}
        <View style={styles.summaryBlock}>
          <Text style={s.heading}>Match statistics</Text>
          <MatchStatistics match={playbackMatch} homeName={homeClub.name} awayName={awayClub.name}/>
        </View>
        <PlayerRatings title={homeClub.name} stats={summary.homePlayers} players={homePlayers} match={playbackMatch}
          clubId={playbackMatch.homeId} duplicateIds={homeDuplicateIds} onOpenPlayer={onOpenPlayer}/>
        <PlayerRatings title={awayClub.name} stats={summary.awayPlayers} players={awayPlayers} match={playbackMatch}
          clubId={playbackMatch.awayId} duplicateIds={awayDuplicateIds} onOpenPlayer={onOpenPlayer}/>
        <View style={styles.returnButton}><Button title="Return to club" id="return-to-club" onPress={returnToClub}/></View>
      </ScrollView>
    </>}
  </View>;
}

const styles=StyleSheet.create({
  screen:{flex:1,minHeight:0,backgroundColor:c.background,paddingHorizontal:colors.space[3],paddingTop:colors.space[2],gap:colors.space[2]},
  matchScoreHeader:{marginHorizontal:-colors.space[3],marginTop:-colors.space[2],paddingHorizontal:colors.space[3],
    paddingTop:colors.space[2],paddingBottom:colors.space[2],gap:colors.space[2],borderBottomLeftRadius:compact(18),borderBottomRightRadius:compact(18)},
  scoreHeaderTop:{minHeight:compact(24),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  kicker:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.wide,color:c.mutedForeground},
  clock:{fontSize:colors.text.md,fontWeight:'800',color:c.primary,minWidth:compact(64),textAlign:'right',fontVariant:['tabular-nums']},
  scoreHeaderTeams:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[1]},
  scoreHeaderTeam:{flex:1,minWidth:0,alignItems:'center',justifyContent:'center',gap:compact(3)},
  scoreHeaderName:{fontSize:colors.text.xs,lineHeight:colors.lineHeight.small,fontWeight:'700',textAlign:'center'},
  score:{minWidth:compact(96),fontSize:colors.text.score,fontWeight:'800',textAlign:'center',fontVariant:['tabular-nums']},
  awayAccent:{height:compact(3),borderRadius:compact(3),width:'100%'},
  progressTrack:{height:compact(4),backgroundColor:c.border,borderRadius:compact(3),overflow:'hidden'},
  progressFill:{height:compact(5),backgroundColor:c.primary},
  liveArea:{flex:1,gap:colors.space[2],minHeight:0},
  waiting:{fontSize:colors.text.lg,color:c.mutedForeground,textAlign:'center',padding:colors.space[4]},
  buildup:{borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:colors.space[3],gap:colors.space[1]},
  buildupLabel:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:colors.tracking.display,color:c.mutedForeground},
  buildupText:{fontSize:colors.text.lg,lineHeight:colors.lineHeight.large,fontWeight:'600',color:c.foreground},
  liveEventLog:{flex:1,minHeight:compact(70),borderWidth:1,borderColor:c.border,backgroundColor:c.card,padding:colors.space[2],gap:colors.space[1]},
  liveEventScroll:{flex:1},
  liveEventContent:{gap:colors.space[1],paddingBottom:colors.space[1]},
  liveEventItem:{borderLeftWidth:compact(3),borderRadius:compact(7),paddingHorizontal:colors.space[1],
    paddingVertical:compact(4),gap:compact(2)},
  liveEventText:{fontSize:colors.text.sm,lineHeight:colors.lineHeight.compact,color:c.foreground},
  liveEventLabel:{fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.normal,color:c.mutedForeground},
  eventCard:{borderWidth:1,borderLeftWidth:compact(4),padding:colors.space[2],gap:colors.space[1],borderRadius:colors.radius},
  eventHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
  eventTitle:{fontSize:colors.text.sm,fontWeight:'700',letterSpacing:colors.tracking.wide,color:c.foreground},
  eventMinute:{fontSize:colors.text.md,fontWeight:'700',color:c.mutedForeground},
  eventText:{fontSize:colors.text.lg,lineHeight:colors.lineHeight.large,color:c.foreground},
  goal:{borderColor:c.primary,backgroundColor:c.accent},
  card:{borderColor:c.warning,backgroundColor:c.card},
  yellowCard:{borderColor:c.yellow,backgroundColor:c.card},
  injury:{borderColor:c.destructive,backgroundColor:c.card},
  save:{borderColor:c.primary,backgroundColor:c.card},
  neutralMoment:{borderColor:c.border,backgroundColor:c.card},
  controls:{gap:colors.space[2],paddingBottom:colors.space[2]},
  speedControls:{flexDirection:'row',gap:colors.space[2]},
  summaryScroll:{flex:1,minHeight:0,alignSelf:'stretch'},
  summaryContent:{gap:colors.space[3],paddingVertical:colors.space[2],paddingBottom:colors.space[4]},
  summaryBlock:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:colors.space[3],gap:colors.space[1]},
  ratingGroup:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:colors.space[3],gap:colors.space[1]},
  returnButton:{paddingBottom:colors.space[2]},
});
