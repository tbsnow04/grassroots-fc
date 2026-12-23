import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useGame } from '@/context/GameContext';
import { ownClub } from '@/game/game';
import { DIVISIONS, divisionState, sortedTable } from '@/game/league';
import { matchdayBudget } from '@/game/finances';
import { accessCapacity, clubCrowdDemand } from '@/game/progression';
import { academyAgeLimitPlayers } from '@/game/academy';
import { ClubBadge } from './ClubBadge';
import { AppText as Text } from './AppText';
import { clubTheme } from './clubTheme';
import { compact } from '@/constants/colors';
import { AnimatedCount, AnimatedProgress } from './UI';

const serif='Fraunces_600SemiBold',sans='Inter_400Regular',medium='Inter_600SemiBold',bold='Inter_700Bold';
export function HomeScreen({onOpenMatch,onOpenLeague,onOpenClub,onOpenSquad,onOpenAcademy}:{
  onOpenMatch:()=>void;onOpenLeague:()=>void;onOpenClub:()=>void;onOpenSquad:()=>void;onOpenAcademy:()=>void;
}) {
  const {game}=useGame();
  const reduceMotion=useReducedMotion();
  if(!game)return null;
  const club=ownClub(game),theme=clubTheme(club),league=divisionState(game),table=sortedTable(league.table);
  const ownRow=league.table.find(row=>row.clubId===club.id);
  const position=table.findIndex(row=>row.clubId===club.id)+1;
  const fixture=league.schedule[game.round]?.find(match=>match.homeId===club.id||match.awayId===club.id);
  const atHome=fixture?.homeId===club.id;
  const opponent=fixture?game.clubs.find(team=>team.id===(atHome?fixture.awayId:fixture.homeId)):undefined;
  const budget=fixture?matchdayBudget(game,Boolean(atHome)):null;
  const capacity=atHome?accessCapacity(game):clubCrowdDemand(game,club);
  const attendance=budget?.attendance??0;
  const attendanceFill=capacity?Math.min(1,attendance/capacity):0;
  const injured=club.squad.filter(player=>player.injury>0).length;
  const academyAlerts=game.academy.candidates.length+academyAgeLimitPlayers(game).length;
  const last=game.lastMatch;
  const lastWasOwn=Boolean(last&&(last.homeId===club.id||last.awayId===club.id));
  const ownGoals=lastWasOwn?(last!.homeId===club.id?last!.homeGoals:last!.awayGoals):0;
  const oppGoals=lastWasOwn?(last!.homeId===club.id?last!.awayGoals:last!.homeGoals):0;
  const recentResults=(game.recentResults??(lastWasOwn&&last?[last]:[])).slice(-3).reverse();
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
    <Animated.View entering={reduceMotion?undefined:FadeInUp.duration(380)}>
    <LinearGradient colors={[theme.primaryDeep,theme.primary]} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.hero}>
      <View style={styles.kickerRow}>
        <Text style={[styles.kicker,{color:theme.accent}]}>SEASON {game.season} · MATCHDAY {Math.min(game.round+1,14)} OF 14</Text>
        <AnimatedCount style={[styles.kicker,{color:theme.onPrimary}]} value={game.cash}
          format={n=>`${n<0?'-':''}£${Math.abs(n).toLocaleString('en-GB')}`}/>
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
    </Animated.View>

    <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(65).duration(380)} style={[styles.matchCard,{borderColor:theme.border}]} testID="home-next-match-card">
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
        <AnimatedProgress progress={attendanceFill} color={theme.primary} trackColor="#e8e6df" style={styles.track}/>
        <Pressable testID="home-go-to-match" accessibilityRole="button" onPress={onOpenMatch}
          style={({pressed})=>[styles.primaryAction,{backgroundColor:theme.primary,opacity:pressed?.82:1}]}>
          <Text style={[styles.primaryActionText,{color:theme.onPrimary}]}>Go to match</Text>
        </Pressable>
      </>:<>
        <Text style={[styles.emptyFixture,{color:theme.muted}]}>All 14 matchdays are complete. Your season review is ready.</Text>
        <Pressable testID="home-open-season-review" accessibilityRole="button" onPress={onOpenClub}
          style={[styles.primaryAction,{backgroundColor:theme.primary}]}>
          <Text style={[styles.primaryActionText,{color:theme.onPrimary}]}>Open club</Text>
        </Pressable>
      </>}
    </Animated.View>

    <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(120).duration(380)} style={styles.statsRow}>
      <StatTile label="Position" value={`${position}${ordinal(position)}`} note={DIVISIONS[game.division]!.name} theme={theme}/>
      <StatTile label="Fans" value={Math.round(club.fanInterest)} note="Fan interest" theme={theme}/>
      <StatTile label="Squad" value={club.squad.length} note={injured?`${injured} injured`:'First team'} theme={theme}/>
    </Animated.View>

    {!!recentResults.length&&<Animated.View entering={reduceMotion?undefined:FadeInUp.delay(165).duration(360)}>
      <View testID="home-latest-results" style={[styles.resultsCard,{borderColor:theme.border}]}>
        <Text style={[styles.sectionTitle,{color:theme.text}]}>Latest results</Text>
        {recentResults.map((result,index)=>{
          const home=game.clubs.find(team=>team.id===result.homeId);
          const away=game.clubs.find(team=>team.id===result.awayId);
          if(!home||!away)return null;
          return <View key={`${result.homeId}-${result.awayId}-${index}`} testID="home-result-row" style={styles.resultRow}>
            <ClubBadge club={home} size={22}/>
            <Text numberOfLines={1} style={[styles.resultTeam,{color:theme.text}]}>{home.name}</Text>
            <Text style={[styles.resultScore,{color:theme.primary}]}>{result.homeGoals}–{result.awayGoals}</Text>
            <ClubBadge club={away} size={22}/>
            <Text numberOfLines={1} style={[styles.resultTeam,{color:theme.text,textAlign:'right'}]}>{away.name}</Text>
          </View>;
        })}
      </View>
    </Animated.View>}

    <Text style={[styles.sectionTitle,styles.newsHeading,{color:theme.text}]}>Latest news</Text>
    <Animated.View entering={reduceMotion?undefined:FadeInUp.delay(180).duration(380)}>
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
    </Animated.View>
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
function StatTile({label,value,note,theme}:{label:string;value:string|number;note:string;theme:ReturnType<typeof clubTheme>}) {
  return <View style={[styles.statTile,{borderColor:theme.border}]}>
    <Text style={[styles.statLabel,{color:theme.muted}]}>{label}</Text>
    {typeof value==='number'
      ?<AnimatedCount style={[styles.statValue,{color:theme.text}]} value={value}/>
      :<Text style={[styles.statValue,{color:theme.text}]}>{value}</Text>}
    <Text numberOfLines={1} style={[styles.statNote,{color:theme.muted}]}>{note}</Text>
  </View>;
}
const styles=StyleSheet.create({
  root:{gap:compact(12),paddingBottom:compact(10)},
  hero:{marginHorizontal:-compact(8),marginTop:-compact(8),paddingHorizontal:compact(20),paddingTop:compact(18),paddingBottom:compact(32),borderBottomLeftRadius:compact(26),borderBottomRightRadius:compact(26)},
  kickerRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:compact(8)},
  kicker:{fontFamily:bold,fontSize:compact(11),letterSpacing:.7,fontVariant:['tabular-nums']},
  heroClub:{flexDirection:'row',alignItems:'center',gap:compact(14),marginTop:compact(20)},
  badgeWrap:{width:compact(58),height:compact(68),alignItems:'center',justifyContent:'center'},
  badgeFallback:{width:compact(48),height:compact(56),textAlign:'center',textAlignVertical:'center',fontFamily:bold,fontSize:compact(16)},
  heroCopy:{flex:1,minWidth:0},
  clubName:{fontFamily:serif,fontSize:compact(29),lineHeight:compact(34)},
  divisionLine:{fontFamily:bold,fontSize:compact(13),marginTop:compact(3),fontVariant:['tabular-nums']},
  recordRow:{flexDirection:'row',alignItems:'center',gap:compact(8),marginTop:compact(9)},
  formMark:{flexDirection:'row',alignItems:'center',gap:compact(4)},
  formDot:{width:compact(9),height:compact(9),borderRadius:compact(5)},
  formLabel:{fontFamily:medium,fontSize:compact(11)},
  formNumber:{fontFamily:bold,fontVariant:['tabular-nums']},
  matchCard:{marginTop:-compact(27),marginHorizontal:compact(6),padding:compact(12),backgroundColor:'#ffffff',borderWidth:1,borderRadius:compact(18),
    shadowColor:'#26324a',shadowOpacity:.08,shadowRadius:compact(12),shadowOffset:{width:0,height:compact(4)},elevation:2},
  cardHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:compact(10)},
  cardTitle:{fontFamily:serif,fontSize:compact(20)},
  derbyPill:{paddingHorizontal:compact(12),paddingVertical:compact(6),borderRadius:compact(18)},
  derbyText:{fontFamily:medium,fontSize:compact(12)},
  teams:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:compact(4)},
  team:{flex:1,minWidth:0,alignItems:'center',gap:compact(3)},
  teamName:{fontFamily:medium,fontSize:compact(13),textAlign:'center',maxWidth:'100%'},
  teamPosition:{fontFamily:bold,fontSize:compact(11),fontVariant:['tabular-nums']},
  versus:{width:compact(66),alignItems:'center'},
  vs:{fontFamily:serif,fontSize:compact(30),lineHeight:compact(34)},
  kickoff:{fontFamily:bold,fontSize:compact(11),fontVariant:['tabular-nums']},
  attendanceMeta:{flexDirection:'row',justifyContent:'space-between',gap:compact(4),marginTop:compact(13),marginBottom:compact(5)},
  attendanceTitle:{fontFamily:medium,fontSize:compact(12)},
  attendanceCount:{fontFamily:bold,fontSize:compact(12),fontVariant:['tabular-nums']},
  track:{height:compact(8),borderRadius:compact(8),overflow:'hidden'},
  fill:{height:'100%',borderRadius:compact(8)},
  primaryAction:{minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:compact(14),marginTop:compact(13)},
  primaryActionText:{fontFamily:serif,fontSize:compact(17)},
  emptyFixture:{fontFamily:sans,fontSize:compact(14),lineHeight:compact(20)},
  statsRow:{flexDirection:'row',gap:compact(8),marginHorizontal:compact(6)},
  statTile:{flex:1,minWidth:0,backgroundColor:'#ffffff',borderWidth:1,borderRadius:compact(16),paddingHorizontal:compact(12),paddingVertical:compact(10),
     shadowColor:'#26324a',shadowOpacity:.06,shadowRadius:compact(7),shadowOffset:{width:0,height:compact(2)},elevation:1},
  statLabel:{fontFamily:medium,fontSize:compact(12)},
  statValue:{fontFamily:bold,fontSize:compact(24),lineHeight:compact(28),fontVariant:['tabular-nums']},
  statNote:{fontFamily:sans,fontSize:compact(10),marginTop:compact(2)},
  newsCard:{minHeight:compact(66),marginHorizontal:compact(6),borderRadius:compact(16),padding:compact(12),flexDirection:'row',alignItems:'center',gap:compact(10)},
  resultsCard:{marginHorizontal:compact(6),padding:compact(12),gap:compact(7),backgroundColor:'#ffffff',borderWidth:1,borderRadius:compact(16)},
  sectionTitle:{fontFamily:serif,fontSize:compact(16),fontWeight:'700'},
  newsHeading:{marginHorizontal:compact(8),marginBottom:-compact(8)},
  resultRow:{minHeight:compact(30),flexDirection:'row',alignItems:'center',gap:compact(5)},
  resultTeam:{flex:1,minWidth:0,fontFamily:medium,fontSize:compact(11)},
  resultScore:{minWidth:compact(40),textAlign:'center',fontFamily:bold,fontSize:compact(13),fontVariant:['tabular-nums']},
  newsIcon:{width:compact(38),height:compact(38),borderRadius:compact(12),alignItems:'center',justifyContent:'center'},
  newsIconText:{fontFamily:bold,fontSize:compact(20)},
  newsCopy:{flex:1,minWidth:0,gap:compact(3)},
  newsTitle:{fontFamily:medium,fontSize:compact(14)},
  newsText:{fontFamily:sans,fontSize:compact(12),lineHeight:compact(16),opacity:.9},
  newsAction:{fontFamily:medium,fontSize:compact(10)},
  leagueLink:{marginHorizontal:compact(8),minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  leagueLinkText:{fontFamily:medium,fontSize:compact(13)},
  leagueArrow:{fontFamily:sans,fontSize:compact(24),lineHeight:compact(26)},
});
