import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { DIVISIONS, divisionState, sortedTable } from '@/game/league';
import { matchdayBudget } from '@/game/finances';
import { accessCapacity, desiredAttendance } from '@/game/progression';
import { academyAgeLimitPlayers } from '@/game/academy';
import { ClubBadge } from './ClubBadge';
import { AppText as Text } from './AppText';
import { clubTheme } from './clubTheme';

const serif='Fraunces_600SemiBold',sans='Inter_400Regular',medium='Inter_600SemiBold',bold='Inter_700Bold';
export function HomeScreen({onOpenMatch,onOpenLeague,onOpenClub,onOpenSquad,onOpenAcademy}:{
  onOpenMatch:()=>void;onOpenLeague:()=>void;onOpenClub:()=>void;onOpenSquad:()=>void;onOpenAcademy:()=>void;
}) {
  const {game}=useGame();
  if(!game)return null;
  const club=ownClub(game),theme=clubTheme(club),league=divisionState(game),table=sortedTable(league.table);
  const ownRow=league.table.find(row=>row.clubId===club.id);
  const position=table.findIndex(row=>row.clubId===club.id)+1;
  const fixture=league.schedule[game.round]?.find(match=>match.homeId===club.id||match.awayId===club.id);
  const atHome=fixture?.homeId===club.id;
  const opponent=fixture?game.clubs.find(team=>team.id===(atHome?fixture.awayId:fixture.homeId)):undefined;
  const budget=fixture?matchdayBudget(game,Boolean(atHome)):null;
  const capacity=atHome?accessCapacity(game):desiredAttendance(club.fanInterest);
  const attendance=budget?.attendance??0;
  const attendanceFill=capacity?Math.min(1,attendance/capacity):0;
  const injured=club.squad.filter(player=>player.injury>0).length;
  const academyAlerts=game.academy.candidates.length+academyAgeLimitPlayers(game).length;
  const last=game.lastMatch;
  const lastWasOwn=Boolean(last&&(last.homeId===club.id||last.awayId===club.id));
  const ownGoals=lastWasOwn?(last!.homeId===club.id?last!.homeGoals:last!.awayGoals):0;
  const oppGoals=lastWasOwn?(last!.homeId===club.id?last!.awayGoals:last!.homeGoals):0;
  const news=injured>0
    ?{title:'Squad availability',copy:`${injured} ${injured===1?'player is':'players are'} currently unavailable.`,action:onOpenSquad,label:'Review squad'}
    :academyAlerts>0
      ?{title:'Youth Academy notice',copy:`${academyAlerts} academy ${academyAlerts===1?'decision needs':'decisions need'} your attention.`,action:onOpenAcademy,label:'Review academy'}
      :lastWasOwn
        ?{title:'Latest result',copy:`${ownGoals>oppGoals?'A win':ownGoals===oppGoals?'A draw':'A defeat'} · ${ownGoals}–${oppGoals} in your last match.`,action:onOpenMatch,label:'Match report'}
        :{title:'Board objectives',copy:`${game.objectives.main.title} · ${game.objectives.main.progress}/${game.objectives.main.target} progress.`,action:onOpenClub,label:'Club objectives'};
  const FormMark=({label,value,color}:{label:string;value:number;color:string})=><View style={styles.formMark}>
    <View style={[styles.formDot,{backgroundColor:color}]}/>
    <Text style={[styles.formLabel,{color:theme.onPrimary}]}>{label} <Text style={styles.formNumber}>{value}</Text></Text>
  </View>;
  return <View testID="home-screen" style={styles.root}>
    <LinearGradient colors={[theme.primaryDeep,theme.primary]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.hero}>
      <View style={styles.kickerRow}>
        <Text style={[styles.kicker,{color:theme.accent}]}>SEASON {game.season} · ROUND {Math.min(game.round+1,14)} OF 14</Text>
        <Text style={[styles.kicker,{color:theme.onPrimary}]}>{game.cash<0?'-':''}£{Math.abs(game.cash).toLocaleString('en-GB')}</Text>
      </View>
      <View style={styles.heroClub}>
        <View style={styles.badgeWrap}>
          <ClubBadge club={club} size={54} testID="home-club-badge"/>
          {!club.identity&&<Text style={[styles.badgeFallback,{backgroundColor:theme.accent,color:theme.onAccent}]}>{club.name.slice(0,2).toUpperCase()}</Text>}
        </View>
        <View style={styles.heroCopy}>
          <Text testID="home-club-name" numberOfLines={1} style={[styles.clubName,{color:theme.onPrimary}]}>{club.name}</Text>
          <Text style={[styles.divisionLine,{color:theme.accent}]}>{DIVISIONS[game.division]!.name} · {position}{ordinal(position)} · {ownRow?.pts??0} pts</Text>
          <View style={styles.recordRow} accessibilityLabel={`Standings record: ${ownRow?.w??0} wins, ${ownRow?.d??0} draws, ${ownRow?.l??0} losses`}>
            <FormMark label="W" value={ownRow?.w??0} color="#54a878"/>
            <FormMark label="D" value={ownRow?.d??0} color="#8f9bad"/>
            <FormMark label="L" value={ownRow?.l??0} color="#d35e51"/>
          </View>
        </View>
      </View>
    </LinearGradient>

    <View style={[styles.matchCard,{borderColor:theme.border}]} testID="home-next-match-card">
      <View style={styles.cardHeader}>
        <Text style={[styles.cardTitle,{color:theme.text}]}>{fixture&&opponent?'Next match':'Season review'}</Text>
        {fixture&&opponent&&opponent.id===club.rivalId&&<View style={[styles.derbyPill,{backgroundColor:theme.accent}]}>
          <Text style={[styles.derbyText,{color:theme.onAccent}]}>{club.derbyName??'Derby day'}</Text>
        </View>}
      </View>
      {fixture&&opponent?<>
        <View style={styles.teams}>
          <View style={styles.team}>
            {atHome?<ClubBadge club={club} size={42}/>:<ClubBadge club={opponent} size={42}/>}
            <Text numberOfLines={1} style={[styles.teamName,{color:theme.text}]}>{atHome?club.name:opponent.name}</Text>
            <Text style={[styles.teamPosition,{color:theme.muted}]}>{atHome?position:table.findIndex(row=>row.clubId===opponent.id)+1}{ordinal(atHome?position:table.findIndex(row=>row.clubId===opponent.id)+1)}</Text>
          </View>
          <View style={styles.versus}>
            <Text style={[styles.vs,{color:theme.primary}]}>VS</Text>
            <Text style={[styles.kickoff,{color:theme.muted}]}>Sat · 15:00</Text>
          </View>
          <View style={styles.team}>
            {atHome?<ClubBadge club={opponent} size={42}/>:<ClubBadge club={club} size={42}/>}
            <Text numberOfLines={1} style={[styles.teamName,{color:theme.text}]}>{atHome?opponent.name:club.name}</Text>
            <Text style={[styles.teamPosition,{color:theme.muted}]}>{atHome?table.findIndex(row=>row.clubId===opponent.id)+1:position}{ordinal(atHome?table.findIndex(row=>row.clubId===opponent.id)+1:position)}</Text>
          </View>
        </View>
        <View style={styles.attendanceMeta}>
          <Text style={[styles.attendanceTitle,{color:theme.text}]}>{atHome?'Expected attendance':'Expected away following'}</Text>
          <Text style={[styles.attendanceCount,{color:theme.muted}]}>{attendance.toLocaleString('en-GB')} / {capacity.toLocaleString('en-GB')}</Text>
        </View>
        <View style={[styles.track,{backgroundColor:'#e8e6df'}]}>
          <View style={[styles.fill,{width:`${Math.max(3,attendanceFill*100)}%`,backgroundColor:theme.primary}]}/>
        </View>
        <Pressable testID="home-go-to-match" accessibilityRole="button" onPress={onOpenMatch}
          style={({pressed})=>[styles.primaryAction,{backgroundColor:theme.primary,opacity:pressed?.82:1}]}>
          <Text style={[styles.primaryActionText,{color:theme.onPrimary}]}>Go to match</Text>
        </Pressable>
      </>:<>
        <Text style={[styles.emptyFixture,{color:theme.muted}]}>All 14 rounds are complete. Your season review is ready.</Text>
        <Pressable testID="home-open-season-review" accessibilityRole="button" onPress={onOpenClub}
          style={[styles.primaryAction,{backgroundColor:theme.primary}]}>
          <Text style={[styles.primaryActionText,{color:theme.onPrimary}]}>Open club</Text>
        </Pressable>
      </>}
    </View>

    <View style={styles.statsRow}>
      <StatTile label="Position" value={`${position}${ordinal(position)}`} note={DIVISIONS[game.division]!.name} theme={theme}/>
      <StatTile label="Fans" value={String(Math.round(club.fanInterest))} note="Fan interest" theme={theme}/>
      <StatTile label="Squad" value={String(club.squad.length)} note={injured?`${injured} injured`:'First team'} theme={theme}/>
    </View>

    <Pressable testID="home-news-card" accessibilityRole="button" onPress={news.action}
      style={({pressed})=>[styles.newsCard,{backgroundColor:theme.primary,opacity:pressed?.86:1}]}>
      <View style={[styles.newsIcon,{backgroundColor:theme.accent}]}>
        <Text style={[styles.newsIconText,{color:theme.onAccent}]}>!</Text>
      </View>
      <View style={styles.newsCopy}>
        <Text style={[styles.newsTitle,{color:theme.onPrimary}]}>{news.title}</Text>
        <Text numberOfLines={2} style={[styles.newsText,{color:theme.onPrimary}]}>{news.copy}</Text>
      </View>
      <Text style={[styles.newsAction,{color:theme.accent}]}>{news.label}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" testID="home-view-league" onPress={onOpenLeague} style={styles.leagueLink}>
      <Text style={[styles.leagueLinkText,{color:theme.primary}]}>View the table</Text>
      <Text style={[styles.leagueArrow,{color:theme.primary}]}>›</Text>
    </Pressable>
  </View>;
}
function ordinal(value:number) {
  const mod=value%100;
  return mod>=11&&mod<=13?'th':value%10===1?'st':value%10===2?'nd':value%10===3?'rd':'th';
}
function StatTile({label,value,note,theme}:{label:string;value:string;note:string;theme:ReturnType<typeof clubTheme>}) {
  return <View style={[styles.statTile,{borderColor:theme.border}]}>
    <Text style={[styles.statLabel,{color:theme.muted}]}>{label}</Text>
    <Text style={[styles.statValue,{color:theme.text}]}>{value}</Text>
    <Text numberOfLines={1} style={[styles.statNote,{color:theme.muted}]}>{note}</Text>
  </View>;
}
const styles=StyleSheet.create({
  root:{gap:12,paddingBottom:10},
  hero:{marginHorizontal:-8,marginTop:-8,paddingHorizontal:20,paddingTop:18,paddingBottom:32,borderBottomLeftRadius:26,borderBottomRightRadius:26},
  kickerRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  kicker:{fontFamily:bold,fontSize:11,letterSpacing:.7,fontVariant:['tabular-nums']},
  heroClub:{flexDirection:'row',alignItems:'center',gap:14,marginTop:20},
  badgeWrap:{width:58,height:68,alignItems:'center',justifyContent:'center'},
  badgeFallback:{width:48,height:56,textAlign:'center',textAlignVertical:'center',fontFamily:bold,fontSize:16},
  heroCopy:{flex:1,minWidth:0},
  clubName:{fontFamily:serif,fontSize:29,lineHeight:34},
  divisionLine:{fontFamily:bold,fontSize:13,marginTop:3,fontVariant:['tabular-nums']},
  recordRow:{flexDirection:'row',alignItems:'center',gap:8,marginTop:9},
  formMark:{flexDirection:'row',alignItems:'center',gap:4},
  formDot:{width:9,height:9,borderRadius:5},
  formLabel:{fontFamily:medium,fontSize:11},
  formNumber:{fontFamily:bold,fontVariant:['tabular-nums']},
  matchCard:{marginTop:-27,marginHorizontal:6,padding:12,backgroundColor:'#ffffff',borderWidth:1,borderRadius:18,
    shadowColor:'#26324a',shadowOpacity:.08,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:2},
  cardHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
  cardTitle:{fontFamily:serif,fontSize:20},
  derbyPill:{paddingHorizontal:12,paddingVertical:6,borderRadius:18},
  derbyText:{fontFamily:medium,fontSize:12},
  teams:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4},
  team:{flex:1,minWidth:0,alignItems:'center',gap:3},
  teamName:{fontFamily:medium,fontSize:13,textAlign:'center',maxWidth:'100%'},
  teamPosition:{fontFamily:bold,fontSize:11,fontVariant:['tabular-nums']},
  versus:{width:66,alignItems:'center'},
  vs:{fontFamily:serif,fontSize:30,lineHeight:34},
  kickoff:{fontFamily:bold,fontSize:11,fontVariant:['tabular-nums']},
  attendanceMeta:{flexDirection:'row',justifyContent:'space-between',gap:4,marginTop:13,marginBottom:5},
  attendanceTitle:{fontFamily:medium,fontSize:12},
  attendanceCount:{fontFamily:bold,fontSize:12,fontVariant:['tabular-nums']},
  track:{height:8,borderRadius:8,overflow:'hidden'},
  fill:{height:'100%',borderRadius:8},
  primaryAction:{height:48,alignItems:'center',justifyContent:'center',borderRadius:14,marginTop:13},
  primaryActionText:{fontFamily:serif,fontSize:17},
  emptyFixture:{fontFamily:sans,fontSize:14,lineHeight:20},
  statsRow:{flexDirection:'row',gap:8,marginHorizontal:6},
  statTile:{flex:1,minWidth:0,backgroundColor:'#ffffff',borderWidth:1,borderRadius:16,paddingHorizontal:12,paddingVertical:10,
    shadowColor:'#26324a',shadowOpacity:.06,shadowRadius:7,shadowOffset:{width:0,height:2},elevation:1},
  statLabel:{fontFamily:medium,fontSize:12},
  statValue:{fontFamily:bold,fontSize:24,lineHeight:28,fontVariant:['tabular-nums']},
  statNote:{fontFamily:sans,fontSize:10,marginTop:2},
  newsCard:{minHeight:66,marginHorizontal:6,borderRadius:16,padding:12,flexDirection:'row',alignItems:'center',gap:10},
  newsIcon:{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center'},
  newsIconText:{fontFamily:bold,fontSize:20},
  newsCopy:{flex:1,minWidth:0,gap:3},
  newsTitle:{fontFamily:medium,fontSize:14},
  newsText:{fontFamily:sans,fontSize:12,lineHeight:16,opacity:.9},
  newsAction:{fontFamily:medium,fontSize:10},
  leagueLink:{marginHorizontal:8,minHeight:30,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  leagueLinkText:{fontFamily:medium,fontSize:13},
  leagueArrow:{fontFamily:sans,fontSize:24,lineHeight:26},
});
