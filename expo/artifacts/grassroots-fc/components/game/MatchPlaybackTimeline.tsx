import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import colors, { compact } from '@/constants/colors';
import { buildMatchStatistics, buildMatchTimeline } from '@/game/playback';
import type { MatchResult, Player } from '@/game/types';
import type { MatchTimelineEntry } from '@/game/playback';
import { s } from './UI';
import { AppText as Text } from './AppText';
import { duplicateSurnamePlayerIds, formatPlayerName } from './playerBadges';

const c=colors.light;
function playerName(players:Player[],id:number|undefined,duplicateIds:ReadonlySet<number>):string {
  if(id===undefined)return '';
  const player=players.find(item=>item.id===id);
  return player?formatPlayerName(player,duplicateIds):`Player ${id}`;
}
function TimelineEvent({entry,homePlayers,awayPlayers,clubColor}:{
  entry:MatchTimelineEntry;homePlayers:Player[];awayPlayers:Player[];clubColor:string;
}) {
  const event=entry.event;
  const players=entry.side==='home'?homePlayers:awayPlayers;
  const duplicateIds=duplicateSurnamePlayerIds(players);
  const involved=players.find(player=>player.id===(event.type==='goal'?event.chance?.attackerId??event.playerId:event.playerId));
  const name=involved?formatPlayerName(involved,duplicateIds):event.playerName??playerName(players,event.playerId,duplicateIds);
  let icon='alert-triangle',detail='',tone=clubColor;
  if(event.type==='goal') {
    icon='award';
    const assisterId=event.chance?.assisterId??event.assistId;
    detail=assisterId===undefined?'':`Assist: ${playerName(players,assisterId,duplicateIds)||event.assistName||''}`;
  } else if(event.type==='yellow') {icon='square';tone=c.yellow;}
  else if(event.type==='red') {icon='square';tone=c.destructive;}
  else if(event.type==='sub') {
    icon='repeat';
    detail=event.replacedPlayerId===undefined?'':`Off: ${playerName(players,event.replacedPlayerId,duplicateIds)||event.replacedPlayerName||''}`;
  } else if(event.type==='injury')tone=c.destructive;
  else if(event.type==='save')icon='shield';
  const background=event.type==='goal'?'#fff5df':event.type==='yellow'?'#fff8dc'
    :event.type==='red'||event.type==='injury'?'#fff0ee':'#ffffff';
  return <View style={[styles.event,entry.side==='home'?styles.home:styles.away,
    {borderLeftColor:tone,backgroundColor:background}]}>
    <View style={styles.eventHeadline}>
      <Feather name={icon as keyof typeof Feather.glyphMap} size={compact(12)} color={tone}/>
      <Text style={styles.eventTitle}>{name}</Text>
    </View>
    {!!detail&&<Text style={styles.eventDetail}>{detail}</Text>}
    {!!entry.score&&<Text style={styles.score}>{entry.score}</Text>}
  </View>;
}

export function MatchTimeline({match,homePlayers,awayPlayers,halfTimeOnly=false,homeColor=c.primary,awayColor='#2861b2'}:{
  match:MatchResult;homePlayers:Player[];awayPlayers:Player[];halfTimeOnly?:boolean;homeColor?:string;awayColor?:string;
}) {
  const entries=useMemo(()=>buildMatchTimeline(match.events,match.homeId),[match]);
  const firstHalf=entries.filter(entry=>entry.minute<=45);
  const secondHalf=entries.filter(entry=>entry.minute>45);
  const row=(entry:MatchTimelineEntry)=><View key={entry.eventIndex} style={styles.row}>
    <View style={styles.side}>{entry.side==='home'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers} clubColor={homeColor}/>}</View>
    <View style={styles.minute}><View style={styles.dot}/><Text style={styles.minuteText}>{entry.minute}′</Text></View>
    <View style={styles.side}>{entry.side==='away'&&<TimelineEvent entry={entry} homePlayers={homePlayers} awayPlayers={awayPlayers} clubColor={awayColor}/>}</View>
  </View>;
  return <View style={styles.block}>
    <Text style={s.heading}>Match timeline</Text>
    <View style={styles.timeline}>
      <View pointerEvents="none" style={styles.centerLine}/>
      <View style={styles.row}>
        <View style={styles.side}/><View style={styles.endpoint}><Text style={styles.endpointTitle}>KICK-OFF</Text><Text style={styles.minuteText}>0′</Text></View><View style={styles.side}/>
      </View>
      {firstHalf.map(row)}
      <View style={styles.row}>
        <View style={styles.side}/><View style={styles.halfTime}><Text style={styles.endpointTitle}>HT</Text><Text style={styles.minuteText}>45′</Text></View><View style={styles.side}/>
      </View>
      {!halfTimeOnly&&secondHalf.map(row)}
      {!halfTimeOnly&&<View style={styles.row}>
        <View style={styles.side}/><View style={styles.endpoint}><Text style={styles.endpointTitle}>FT</Text><Text style={styles.minuteText}>90′</Text></View><View style={styles.side}/>
      </View>}
    </View>
  </View>;
}

export function MatchStatistics({match,homeName,awayName}:{
  match:MatchResult;homeName:string;awayName:string;
}) {
  const rows=buildMatchStatistics(match);
  return <View testID="match-statistics" style={styles.statistics}>
    <View style={styles.statsHeader}>
      <Text numberOfLines={1} style={[styles.statsTeam,styles.statsHome]}>{homeName}</Text>
      <View style={styles.statsLabelSpacer}/>
      <Text numberOfLines={1} style={[styles.statsTeam,styles.statsAway]}>{awayName}</Text>
    </View>
    {rows.map(row=><View key={row.label} style={styles.statsRow}>
      <Text style={[styles.statsValue,styles.statsHome]}>{row.home}</Text>
      <Text style={styles.statsLabel}>{row.label}</Text>
      <Text style={[styles.statsValue,styles.statsAway]}>{row.away}</Text>
    </View>)}
  </View>;
}

const styles=StyleSheet.create({
  block:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,padding:colors.space[2],gap:colors.space[2]},
  timeline:{position:'relative',gap:colors.space[1]},
  centerLine:{position:'absolute',top:compact(6),bottom:compact(6),left:'50%',width:1,backgroundColor:c.border},
  row:{flexDirection:'row',alignItems:'center',minHeight:44,gap:colors.space[1]},
  side:{flex:1,minWidth:0},
  minute:{width:compact(46),alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1},
  dot:{width:compact(8),height:compact(8),borderRadius:compact(4),backgroundColor:c.primary},
  minuteText:{fontSize:colors.text.xs,fontWeight:'700',color:c.mutedForeground,backgroundColor:c.card,textAlign:'center'},
  endpoint:{width:compact(46),alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1,backgroundColor:c.card},
  endpointTitle:{fontSize:colors.text.xs,fontWeight:'700',letterSpacing:colors.tracking.compact,color:c.mutedForeground,textAlign:'center',backgroundColor:c.card},
  halfTime:{width:compact(46),alignItems:'center',justifyContent:'center',gap:colors.space[1],zIndex:1,backgroundColor:c.card,borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1]},
  event:{gap:compact(2),minHeight:compact(36),justifyContent:'center',borderLeftWidth:compact(3),
    borderRadius:compact(6),paddingHorizontal:compact(5),paddingVertical:compact(3)},
  eventHeadline:{flexDirection:'row',alignItems:'center',gap:compact(3)},
  home:{alignItems:'flex-end'},away:{alignItems:'flex-start'},
  eventTitle:{fontSize:colors.text.sm,lineHeight:colors.lineHeight.compact,fontWeight:'600',color:c.foreground},
  eventDetail:{fontSize:colors.text.xs,lineHeight:colors.lineHeight.small,color:c.mutedForeground},
  score:{fontSize:colors.text.xs,fontWeight:'700',color:c.primary},
  statistics:{gap:colors.space[1]},
  statsHeader:{flexDirection:'row',alignItems:'center',gap:colors.space[2],paddingBottom:colors.space[1]},
  statsTeam:{flex:1,minWidth:0,fontSize:colors.text.xs,fontWeight:'700',color:c.mutedForeground},
  statsLabelSpacer:{width:compact(92)},
  statsRow:{flexDirection:'row',alignItems:'center',gap:colors.space[2],minHeight:compact(30)},
  statsValue:{flex:1,fontSize:colors.text.md,fontWeight:'600',color:c.foreground,fontVariant:['tabular-nums']},
  statsLabel:{width:compact(92),textAlign:'center',fontSize:colors.text.sm,color:c.mutedForeground},
  statsHome:{textAlign:'right'},
  statsAway:{textAlign:'left'},
});
