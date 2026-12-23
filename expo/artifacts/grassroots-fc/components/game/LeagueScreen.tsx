import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { compact } from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { DIVISIONS, divisionState, sortedTable } from '@/game/league';
import { averageAge } from '@/game/players';
import { ClubBadge } from './ClubBadge';
import { AppText as Text } from './AppText';
import { clubTheme } from './clubTheme';
import { duplicateSurnamePlayerIds, formatPlayerName } from './playerBadges';
import { AnimatedCount } from './UI';
import type { MatchResult, TableRow } from '@/game/types';

const serif='Fraunces_600SemiBold',sans='Inter_400Regular',medium='Inter_600SemiBold',bold='Inter_700Bold';
export function LeagueScreen() {
  const {game}=useGame();
  const reduceMotion=useReducedMotion();
  const [selectedDivision,setSelectedDivision]=useState<number|null>(null);
  const [selectedClub,setSelectedClub]=useState<string|null>(null);
  if(!game)return null;
  const division=selectedDivision??game.division,theme=clubTheme(game.clubs.find(club=>club.id===game.ownClubId));
  const state=divisionState(game,division),rows=sortedTable(state.table);
  const previousRanks=game.round>0&&game.lastRound.length?previousRoundRanks(state.table,game.lastRound):null;
  const selected=game.clubs.find(club=>club.id===selectedClub);
  const selectedDuplicateIds=selected?duplicateSurnamePlayerIds(selected.squad):new Set<number>();
  return <View testID="league-screen" style={styles.root}>
    <View style={[styles.leagueHeader,{backgroundColor:theme.primary}]}>
      <Text style={[styles.season,{color:theme.accent}]}>SEASON {game.season} · {game.round===0?'MATCHDAY 1 OF 14':`AFTER MATCHDAY ${game.round}`}</Text>
      <Text testID="league-division-title" style={[styles.divisionTitle,{color:theme.onPrimary}]}>{DIVISIONS[division]!.name}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {[...DIVISIONS].map(item=>{
          const actualIndex=DIVISIONS.indexOf(item);
          const label=actualIndex===3?'Premier':actualIndex===2?'Div One':actualIndex===1?'Div Two':'National';
          const active=division===actualIndex;
          return <Pressable key={item.name} testID={`league-division-${actualIndex}`}
            accessibilityRole="button" accessibilityState={{selected:active}}
            onPress={()=>{setSelectedDivision(actualIndex);setSelectedClub(null);}}
            style={({pressed})=>[styles.chip,active?{backgroundColor:theme.accent}:{backgroundColor:'rgba(255,255,255,.12)'},{opacity:pressed?.75:1}]}>
            <Text style={[styles.chipText,{color:active?theme.onAccent:theme.onPrimary}]}>{label}</Text>
          </Pressable>;
        })}
      </ScrollView>
    </View>
    <View style={[styles.tableCard,{borderColor:theme.border}]}>
      <View style={styles.tableHead}>
        <Text style={[styles.headerText,styles.positionCol,{color:theme.muted}]}>#</Text>
        <Text style={[styles.headerText,styles.clubCol,{color:theme.muted}]}>Club</Text>
        <Text style={[styles.headerText,styles.numCol,{color:theme.muted}]}>P</Text>
        <Text style={[styles.headerText,styles.gdCol,{color:theme.muted}]}>GD</Text>
        <Text style={[styles.headerText,styles.pointsCol,{color:theme.muted}]}>Pts</Text>
      </View>
      {rows.map((row,index)=>{
        const club=game.clubs.find(team=>team.id===row.clubId)!;
        const mine=club.id===game.ownClubId;
        const promoted=index<2&&division<DIVISIONS.length-1;
        const relegated=index>=rows.length-2&&division>0;
        const goalDifference=row.gf-row.ga;
        const previousPosition=previousRanks?.get(row.clubId);
        const movement=previousPosition===undefined?0:previousPosition-(index+1);
        return <Animated.View key={row.clubId} layout={reduceMotion?undefined:LinearTransition.duration(380)}
          entering={reduceMotion?undefined:FadeInUp.delay(Math.min(index*24,180)).duration(320)}>
        <Pressable testID={`league-club-row-${row.clubId}`}
          accessibilityRole="button" accessibilityLabel={`Open ${club.name} squad. Position ${index+1}, ${row.p} played, ${row.w} wins, ${row.d} draws, ${row.l} losses, ${row.pts} points`}
          accessibilityState={{selected:selectedClub===club.id}}
          onPress={()=>setSelectedClub(selectedClub===club.id?null:club.id)}
          style={({pressed})=>[
            styles.row,
            !mine&&index<rows.length-1&&{borderBottomColor:theme.border,borderBottomWidth:StyleSheet.hairlineWidth},
            mine&&{backgroundColor:theme.primary},
            {opacity:pressed?.82:1},
          ]}>
          <View style={[styles.zone,{backgroundColor:mine?'transparent':promoted?'#278454':relegated?'#c44739':'transparent'}]}/>
          <Text style={[styles.positionCol,styles.positionText,{color:mine?theme.onPrimary:theme.text}]}>{index+1}</Text>
          <View style={styles.clubCol}>
            <ClubBadge club={club} size={26} testID={`league-club-badge-${club.id}`}/>
            <View style={styles.nameAndRecord}>
              <View style={styles.clubNameLine}>
                <Text numberOfLines={1} style={[styles.clubName,{color:mine?theme.onPrimary:theme.text,fontFamily:mine?bold:medium}]}>{club.name}</Text>
                {(promoted||relegated)&&<Text style={[styles.zoneTag,{backgroundColor:promoted?'#278454':'#c44739'}]}>{promoted?'↑':'↓'}</Text>}
                {!!movement&&<Text style={[styles.movementTag,{backgroundColor:movement>0?'#278454':'#c44739'}]}>{movement>0?'▲':'▼'} {Math.abs(movement)}</Text>}
              </View>
              <View style={styles.recordDots} accessibilityElementsHidden>
                <Record label="W" value={row.w} color={mine?'#5bb881':'#278454'} muted={mine}/>
                <Record label="D" value={row.d} color={mine?'#aab4c6':'#9aa3b0'} muted={mine}/>
                <Record label="L" value={row.l} color={mine?'#e2796c':'#c44739'} muted={mine}/>
              </View>
            </View>
          </View>
          <Text style={[styles.numCol,styles.number,{color:mine?theme.onPrimary:theme.text}]}>{row.p}</Text>
          <Text style={[styles.gdCol,styles.number,{color:mine?theme.onPrimary:theme.text}]}>{goalDifference>0?'+':''}{goalDifference}</Text>
          <AnimatedCount value={row.pts} style={[styles.pointsCol,styles.points,{color:mine?theme.accent:theme.text}]}/>
        </Pressable></Animated.View>;
      })}
    </View>
    <View style={styles.legend}>
      {division<DIVISIONS.length-1&&<Legend color="#278454" label="Promotion"/>}
      {division>0&&<Legend color="#c44739" label="Relegation"/>}
      <Text style={[styles.wdlLegend,{color:theme.muted}]}>W / D / L = standings totals</Text>
    </View>
    {selected&&<View testID={`league-selected-${selected.id}`} style={[styles.selectedCard,{borderColor:theme.border}]}>
      <View style={styles.selectedTitle}>
        <ClubBadge club={selected} size={28}/>
        <Text style={[styles.selectedName,{color:theme.text}]}>{selected.name}</Text>
      </View>
      <Text style={[styles.selectedDetail,{color:theme.muted}]}>{selected.squad.length} players · average age {averageAge(selected.squad).toFixed(1)}</Text>
      {selected.squad.map(player=><Text key={player.id} style={[styles.playerDetail,{color:theme.text}]}>
        {formatPlayerName(player,selectedDuplicateIds)} · {player.subPosition} · {player.age} · {player.overall} OVR{player.injury?' · Injured':''}{player.ban?' · Banned':''}
      </Text>)}
    </View>}
    <View style={[styles.secondaryCard,{borderColor:theme.border}]}>
      <Text style={[styles.secondaryTitle,{color:theme.text}]}>Next matchday</Text>
      {game.round<14?state.schedule[game.round]!.map(fixture=>{
        const home=game.clubs.find(team=>team.id===fixture.homeId)!;
        const away=game.clubs.find(team=>team.id===fixture.awayId)!;
        return <View key={`${fixture.homeId}-${fixture.awayId}`} style={styles.fixtureRow}>
          <ClubBadge club={home} size={20}/>
          <Text numberOfLines={1} style={[styles.fixtureClub,{color:theme.text}]}>{home.name}</Text>
          <Text style={[styles.vs,{color:theme.muted}]}>vs</Text>
          <ClubBadge club={away} size={20}/>
          <Text numberOfLines={1} style={[styles.fixtureClub,{color:theme.text}]}>{away.name}</Text>
        </View>;
      }):<Text style={[styles.selectedDetail,{color:theme.muted}]}>The season is complete. Review the final table before starting the next season.</Text>}
      {!!game.lastRound.length&&<>
        <Text style={[styles.secondaryTitle,{color:theme.text,marginTop:compact(8)}]}>Latest results</Text>
        {game.lastRound.map(result=>{
          const home=game.clubs.find(team=>team.id===result.homeId)!;
          const away=game.clubs.find(team=>team.id===result.awayId)!;
          return <View key={`${result.homeId}-${result.awayId}`} style={styles.fixtureRow}>
            <ClubBadge club={home} size={20}/>
            <Text numberOfLines={1} style={[styles.fixtureClub,{color:theme.text}]}>{home.name}</Text>
            <Text style={[styles.resultScore,{color:theme.primary}]}>{result.homeGoals}–{result.awayGoals}</Text>
            <ClubBadge club={away} size={20}/>
            <Text numberOfLines={1} style={[styles.fixtureClub,{color:theme.text}]}>{away.name}</Text>
          </View>;
        })}
      </>}
    </View>
  </View>;
}
function Record({label,value,color,muted}:{label:string;value:number;color:string;muted:boolean}) {
  return <View style={styles.recordItem}><View style={[styles.recordDot,{backgroundColor:color}]}/>
    <Text style={[styles.recordValue,{color:muted?'#ffffff':'#4b5565'}]}>{label}{value}</Text>
  </View>;
}
function Legend({color,label}:{color:string;label:string}) {
  return <View style={styles.legendItem}><View style={[styles.legendSwatch,{backgroundColor:color}]}/>
    <Text style={styles.legendText}>{label}</Text></View>;
}
function previousRoundRanks(current:TableRow[],results:MatchResult[]):Map<string,number> {
  const previous=current.map(row=>({...row}));
  for(const result of results) {
    const home=previous.find(row=>row.clubId===result.homeId);
    const away=previous.find(row=>row.clubId===result.awayId);
    if(!home||!away)continue;
    home.p-=1;home.gf-=result.homeGoals;home.ga-=result.awayGoals;
    away.p-=1;away.gf-=result.awayGoals;away.ga-=result.homeGoals;
    if(result.homeGoals>result.awayGoals){home.w-=1;home.pts-=3;away.l-=1;}
    else if(result.homeGoals<result.awayGoals){away.w-=1;away.pts-=3;home.l-=1;}
    else{home.d-=1;home.pts-=1;away.d-=1;away.pts-=1;}
  }
  return new Map(sortedTable(previous).map((row,index)=>[row.clubId,index+1]));
}
const styles=StyleSheet.create({
  root:{gap:compact(10),paddingBottom:compact(12)},
  leagueHeader:{marginHorizontal:-compact(8),marginTop:-compact(8),paddingHorizontal:compact(18),paddingTop:compact(18),paddingBottom:compact(16),borderBottomLeftRadius:compact(26),borderBottomRightRadius:compact(26)},
  season:{fontFamily:bold,fontSize:compact(11),letterSpacing:.8},
  divisionTitle:{fontFamily:serif,fontSize:compact(34),lineHeight:compact(40),marginTop:compact(2)},
  chips:{flexDirection:'row',gap:compact(7),paddingTop:compact(11)},
  chip:{minHeight:44,paddingHorizontal:compact(15),borderRadius:compact(20),alignItems:'center',justifyContent:'center'},
  chipText:{fontFamily:medium,fontSize:compact(13)},
  tableCard:{marginHorizontal:compact(4),backgroundColor:'#ffffff',borderWidth:1,borderRadius:compact(18),overflow:'hidden',
    shadowColor:'#26324a',shadowOpacity:.07,shadowRadius:compact(10),shadowOffset:{width:0,height:compact(3)},elevation:2},
  tableHead:{height:compact(35),flexDirection:'row',alignItems:'center',paddingRight:compact(10)},
  headerText:{fontFamily:medium,fontSize:compact(11),textAlign:'center'},
  positionCol:{width:compact(37),flexShrink:0,textAlign:'center'},
  clubCol:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:compact(8)},
  numCol:{width:compact(32),flexShrink:0,textAlign:'center'},
  gdCol:{width:compact(43),flexShrink:0,textAlign:'center'},
  pointsCol:{width:compact(37),flexShrink:0,textAlign:'right'},
  row:{minHeight:44,flexDirection:'row',alignItems:'center',paddingRight:compact(10)},
  zone:{width:compact(3),alignSelf:'stretch',borderTopRightRadius:compact(3),borderBottomRightRadius:compact(3),marginRight:compact(2)},
  positionText:{fontFamily:medium,fontSize:compact(13)},
  nameAndRecord:{flex:1,minWidth:0,gap:compact(3)},
  clubNameLine:{flexDirection:'row',alignItems:'center',gap:compact(5),minWidth:0},
  clubName:{fontSize:compact(14),flexShrink:1},
  zoneTag:{overflow:'hidden',color:'#ffffff',fontFamily:bold,fontSize:compact(9),borderRadius:compact(5),paddingHorizontal:compact(4),paddingVertical:compact(1)},
  movementTag:{overflow:'hidden',color:'#ffffff',fontFamily:bold,fontSize:compact(9),borderRadius:compact(5),paddingHorizontal:compact(4),paddingVertical:compact(1)},
  recordDots:{flexDirection:'row',alignItems:'center',gap:compact(6)},
  recordItem:{flexDirection:'row',alignItems:'center',gap:compact(3)},
  recordDot:{width:compact(8),height:compact(8),borderRadius:compact(5)},
  recordValue:{fontFamily:bold,fontSize:compact(9),fontVariant:['tabular-nums']},
  number:{fontFamily:bold,fontSize:compact(13),fontVariant:['tabular-nums']},
  points:{fontFamily:bold,fontSize:compact(17),fontVariant:['tabular-nums']},
  legend:{minHeight:compact(24),flexDirection:'row',alignItems:'center',gap:compact(14),paddingHorizontal:compact(10)},
  legendItem:{flexDirection:'row',alignItems:'center',gap:compact(5)},
  legendSwatch:{width:compact(10),height:compact(10),borderRadius:compact(2)},
  legendText:{fontFamily:sans,fontSize:compact(12),color:'#4b5565'},
  wdlLegend:{fontFamily:sans,fontSize:compact(10),marginLeft:'auto'},
  selectedCard:{marginHorizontal:compact(4),padding:compact(12),borderWidth:1,borderRadius:compact(16),backgroundColor:'#ffffff',gap:compact(6)},
  selectedTitle:{flexDirection:'row',alignItems:'center',gap:compact(9)},
  selectedName:{fontFamily:serif,fontSize:compact(18)},
  selectedDetail:{fontFamily:sans,fontSize:compact(12)},
  playerDetail:{fontFamily:sans,fontSize:compact(11),lineHeight:compact(17),borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#e8e6df',paddingVertical:compact(3)},
  secondaryCard:{marginHorizontal:compact(4),padding:compact(12),borderWidth:1,borderRadius:compact(16),backgroundColor:'#ffffff',gap:compact(4)},
  secondaryTitle:{fontFamily:serif,fontSize:compact(17),marginBottom:compact(3)},
  fixtureRow:{minHeight:compact(29),flexDirection:'row',alignItems:'center',gap:compact(5)},
  fixtureClub:{flex:1,minWidth:0,fontFamily:sans,fontSize:compact(10)},
  vs:{fontFamily:medium,fontSize:compact(9)},
  resultScore:{width:compact(34),textAlign:'center',fontFamily:bold,fontSize:compact(12),fontVariant:['tabular-nums']},
});
