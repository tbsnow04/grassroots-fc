import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import colors, { compact } from '@/constants/colors';
import { DIVISIONS } from '@/game/league';
import { academyCapacity } from '@/game/academy';
import { hasFacility } from '@/game/progression';
import { groupSeasonAwards, objectiveResultText, seasonAwardGroupTitle } from '@/game/seasonReviewDisplay';
import type { GameState, SeasonReview } from '@/game/types';
import { ownClub } from '@/game/game';
import { clubTheme } from './clubTheme';
import { Button, Line, money, Note, Panel, s } from './UI';
import { AppText as Text } from './AppText';

const c=colors.light;
type Props={
  game:GameState;
  review:SeasonReview;
  pending:boolean;
  error?:string|null;
  onClose:()=>void;
  onStartSeason:()=>void;
  onOpenPlayer:(id:number)=>void;
  onViewAcademy:()=>void;
  onViewTransfers:()=>void;
};
function cashSum(review:SeasonReview,match:(description:string)=>boolean):number {
  return review.ledger.filter(entry=>match(entry.description)).reduce((sum,entry)=>sum+entry.amount,0);
}
function pointsContext(review:SeasonReview):string {
  const ordered=review.finalTables.find(table=>table.division===review.division)?.rows??[];
  const rank=review.position;
  const ownRow=ordered[rank-1];
  if(!ownRow)return 'Final league table is not available for this older save.';
  if(review.newDivision>review.division) {
    const third=ordered[2];
    return `Promoted · ${Math.max(0,ownRow.pts-(third?.pts??ownRow.pts))} points clear of 3rd`;
  }
  if(review.newDivision<review.division) {
    const sixth=ordered[5];
    return `Relegated · ${Math.max(0,(sixth?.pts??ownRow.pts)-ownRow.pts)} points from safety`;
  }
  if(review.division<DIVISIONS.length-1) {
    const third=ordered[2];
    return `${Math.max(0,(third?.pts??ownRow.pts)-ownRow.pts)} points from promotion`;
  }
  const seventh=ordered[6];
  return `${Math.max(0,ownRow.pts-(seventh?.pts??ownRow.pts))} points above the drop`;
}
function AwardCard({title,award,detail}:{title:string;award:SeasonReview['awards']['playerOfSeason'];detail:string}) {
  return <View style={styles.awardCard}>
    <Text style={styles.eyebrow}>{title}</Text>
    {award
      ?<><Text style={styles.awardName}>{award.playerName}</Text>
        <Text style={s.note}>{award.clubName} · age {award.age} · {award.overall} OVR</Text>
        <Text style={s.note}>{detail}</Text></>
      :<Text style={s.note}>No eligible player this season.</Text>}
  </View>;
}
export function SeasonReviewScreen({
  game,review,pending,error,onClose,onStartSeason,onOpenPlayer,onViewAcademy,onViewTransfers,
}:Props) {
  const [step,setStep]=useState(0);
  const own=ownClub(game);
  const theme=clubTheme(own);
  const currentStatus=useMemo(()=>new Map(review.expiringContracts.map(item=>{
    const player=own.squad.find(candidate=>candidate.id===item.playerId);
    const status=!player||player.contract.leaveAtExpiry?'leaving':
      player.contract.endSeason>review.season?'renewed':item.status;
    return [item.playerId,status] as const;
  })),[own.squad,review.expiringContracts,review.season]);
  const income=cashSum(review,description=>
    description==='Home ticket receipts'||description==='Away allocation'||
    description==='Sponsorship & commercial'||description==='Club Store',
  );
  const tickets=cashSum(review,description=>description==='Home ticket receipts'||description==='Away allocation');
  const sponsors=cashSum(review,description=>description==='Sponsorship & commercial');
  const store=cashSum(review,description=>description==='Club Store');
  const wages=-cashSum(review,description=>description==='Matchday wages');
  const transfersIn=cashSum(review,description=>
    /sold|sale/i.test(description)&&!description.startsWith('Academy'),
  );
  const transfersOut=-cashSum(review,description=>description.startsWith('Signed ')&&description.includes(' from '));
  const facilities=-cashSum(review,description=>
    description.startsWith('Built ')||description.startsWith('Upgraded Youth Academy'),
  );
  const prizeAndBonuses=cashSum(review,description=>
    /Division prize|Promotion bonus|objective reward/i.test(description),
  );
  const academyCandidates=pending?game.academy.candidates.length:review.academyCandidates;
  const academySpaces=pending
    ?Math.max(0,academyCapacity(game.academy.level)-game.academy.players.length):review.academySpaces;
  const steps=[`Season ${review.season} complete`,'Board and money','Awards and development',
    `Before season ${review.season+1}`];
  const objective=review.objectiveReview;
  const awardGroups=groupSeasonAwards(review.awards);
  const title=steps[step]!;
  const statusFor=(id:number)=>currentStatus.get(id)??'pending';
  const actionButtons=(
    <View style={styles.footer}>
      <View style={styles.footerRow}>
        <View style={styles.footerButton}>
          <Button title="Back" secondary disabled={step===0} id="season-review-back" onPress={()=>setStep(value=>Math.max(0,value-1))}/>
        </View>
        {step<steps.length-1
          ?<View style={styles.footerButton}>
            <Button title="Next" id="season-review-next" onPress={()=>setStep(value=>Math.min(steps.length-1,value+1))}/>
          </View>
          :pending
            ?<View style={styles.footerButton}>
              <Button title={`Start season ${review.season+1}`} id="season-review-start"
                onPress={onStartSeason}/>
            </View>
            :<View style={styles.footerButton}>
              <Button title="Close review" secondary id="season-review-close" onPress={onClose}/>
            </View>}
      </View>
      {!!error&&<Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
    </View>
  );
  return <View testID="season-review-screen" style={[styles.screen,{backgroundColor:theme.background}]}>
    <View style={[styles.header,{backgroundColor:theme.primary}]}>
      <View style={styles.headerCopy}>
        <Text style={[styles.eyebrow,{color:theme.accent}]}>SEASON {review.season} REVIEW · {step+1} OF 4</Text>
        <Text testID="season-review-title" style={[styles.title,{color:theme.onPrimary}]}>{title}</Text>
      </View>
      <Button title={pending?'View club':'Close'} secondary
        id={pending?'season-review-dismiss':'season-review-close-top'} onPress={onClose}/>
    </View>
    <View style={styles.progressRow} accessibilityLabel={`Review step ${step+1} of 4`}>
      {steps.map((item,index)=><View key={item}
        style={[styles.progressTrack,index<=step&&styles.progressDone,{backgroundColor:index<=step?theme.accent:theme.border}]}/>)}
    </View>
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content} testID="season-review-scroll">
      {step===0&&<>
        <Panel title="Your season">
          <Text style={s.text}>{review.newDivision>review.division?'Promoted':review.newDivision<review.division?'Relegated':'Stayed in division'} ·
            {' '}finished {review.position} in {DIVISIONS[review.division]!.name}.</Text>
          <Note>{pointsContext(review)}.</Note>
        </Panel>
        {review.migrated
          ?<Panel title="Previous season">
            <Note>This older save contains the season summary, but not the full table and award details.</Note>
          </Panel>
          :<Panel title={`${DIVISIONS[review.division]!.name} final table`}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tablePosition,styles.tableHeading]}>#</Text>
              <Text style={[styles.tableName,styles.tableHeading]}>Club</Text>
              <Text style={[styles.tablePoints,styles.tableHeading]}>Pts</Text>
            </View>
            {(review.finalTables.find(table=>table.division===review.division)?.rows??[]).map((row,index)=>
              <View key={row.clubId} testID={`review-table-row-${row.clubId}`}
                style={[styles.tableRow,row.movement==='promoted'&&styles.promotedRow,
                  row.movement==='relegated'&&styles.relegatedRow]}>
                <Text style={styles.tablePosition}>{index+1}</Text>
                <Text numberOfLines={1} style={styles.tableName}>{row.name}</Text>
                <Text style={styles.tablePoints}>{row.pts}</Text>
                {row.movement!=='none'&&<Text style={[styles.movementLabel,
                  row.movement==='promoted'?styles.promotedText:styles.relegatedText]}>
                  {row.movement==='promoted'?'UP':'DOWN'}
                </Text>}
              </View>,
            )}
          </Panel>}
        {!review.migrated&&<Panel title="Around the leagues">
          {review.champions.map(champion=><Line key={champion.division}
            label={DIVISIONS[champion.division]!.name} value={champion.clubName}/>)}
          <Text style={styles.sectionLabel}>Promoted from National League</Text>
          {review.nationalLeaguePromotions.map(club=><Text key={club.clubId} style={s.text}>{club.clubName}</Text>)}
        </Panel>}
      </>}
      {step===1&&<>
        <Panel title="Board objectives">
          <View style={styles.objectiveTitle}>
            <Ionicons name={objective.main.completed?'checkmark-circle':'close-circle'} size={compact(20)}
              color={objective.main.completed?c.primary:c.destructive}
              accessibilityLabel={objective.main.completed?'Met':'Missed'}/>
            <Text style={styles.objectiveText}>Main goal · {objective.main.completed?'Met':'Missed'}</Text>
          </View>
          <Text style={s.text}>{objectiveResultText(objective.main,review.position)}</Text>
          <Note>Reward {money(objective.mainCashReward)} · fans {objective.mainFanChange>0?'+':''}{objective.mainFanChange}</Note>
          <View style={styles.rule}/>
          <View style={styles.objectiveTitle}>
            <Ionicons name={objective.side.completed?'checkmark-circle':'close-circle'} size={compact(20)}
              color={objective.side.completed?c.primary:c.destructive}
              accessibilityLabel={objective.side.completed?'Met':'Missed'}/>
            <Text style={styles.objectiveText}>Side goal · {objective.side.completed?'Met':'Missed'}</Text>
          </View>
          <Text style={s.text}>{objectiveResultText(objective.side,review.position)}</Text>
          <Note>Reward {money(objective.sideCashReward)} · fans {objective.sideFanChange>0?'+':''}{objective.sideFanChange}</Note>
        </Panel>
        <Panel title="Board message"><Text style={s.text}>{review.boardQuote}</Text></Panel>
        <Panel title="Season money">
          <Line label="Tickets and allocations" value={money(tickets)}/>
          <Line label="Sponsors" value={money(sponsors)}/>
          {hasFacility(game,'megastore')&&<Line label="Club Store" value={money(store)}/>}
          <Line label="Total income" value={money(income)}/>
          <Line label="Wages" value={`−${money(wages)}`}/>
          <Line label="Transfer income" value={money(transfersIn)}/>
          <Line label="Transfer spending" value={`−${money(transfersOut)}`}/>
          <Line label="Facilities built" value={`−${money(facilities)}`}/>
          <Line label="Prizes and bonuses" value={money(prizeAndBonuses)}/>
          <View style={styles.rule}/>
          <Line label="Season cash change" value={`${review.cashChange>=0?'+':'−'}${money(Math.abs(review.cashChange))}`}/>
          <Line label="Cash now" value={money(review.endingCash)}/>
          <Note>Starting cash was {money(review.startingCash)}. Amounts are summed from the season ledger.</Note>
        </Panel>
      </>}
      {step===2&&<>
        <View style={styles.awardGrid}>
          {awardGroups.map(group=><AwardCard key={group.award.playerId}
            title={seasonAwardGroupTitle(group.titles)} award={group.award}
            detail={`${group.award.averageRating.toFixed(1)} average rating · ${group.award.appearances} appearances · ${group.award.goals} goals`}/>)}
          <AwardCard title="Your Player of the Season" award={review.awards.yourPlayerOfSeason}
            detail={`${review.awards.yourPlayerOfSeason?.averageRating.toFixed(1)??'–'} average rating · ${review.awards.yourPlayerOfSeason?.appearances??0} appearances`}/>
        </View>
        <Panel title="Your squad this summer">
          {review.development.length
            ?review.development.map(player=>{
              const change=player.after-player.before;
              return <View key={player.playerId} style={styles.developmentRow}>
                <Text numberOfLines={1} style={[styles.developmentName,
                  {color:change>0?c.primary:c.destructive}]}>
                  {change>0?'▲':'▼'} {player.playerName}
                </Text>
                <Text style={[styles.developmentValue,{color:change>0?c.primary:c.destructive}]}>
                  {player.before} → {player.after} ({change>0?'+':''}{change})
                </Text>
              </View>;
            })
            :<Note>No first-team overall ratings changed this summer.</Note>}
          {review.retirements.length>0&&<>
            <Text style={styles.sectionLabel}>Retired</Text>
            {review.retirements.map(name=><Text key={name} style={s.text}>{name}</Text>)}
          </>}
        </Panel>
      </>}
      {step===3&&<>
        <Panel title="Contracts ending this season">
          {review.expiringContracts.length
            ?review.expiringContracts.map(contract=>{
              const status=statusFor(contract.playerId);
              return <View key={contract.playerId} style={styles.contractRow}>
                <View style={styles.contractCopy}>
                  <Text numberOfLines={1} style={styles.contractName}>{contract.playerName}</Text>
                  <Text style={s.note}>{money(contract.weeklyWage)}/week</Text>
                </View>
                {pending&&status==='pending'
                  ?<Button title="Talk" secondary id={`review-talk-${contract.playerId}`}
                    onPress={()=>onOpenPlayer(contract.playerId)}/>
                  :<Text style={[styles.statusText,status==='leaving'?styles.relegatedText:styles.promotedText]}>
                    {status==='renewed'?'Renewed':'Leaving'}
                  </Text>}
              </View>;
            })
            :<Note>No first-team contracts end this season.</Note>}
        </Panel>
        <Panel title="Youth Academy">
          <Line label="New candidates" value={academyCandidates}/>
          <Line label="Available spaces" value={academySpaces}/>
          <Button title="View academy" secondary id="review-view-academy" onPress={onViewAcademy}/>
        </Panel>
        <Panel title="Transfer window">
          <Line label="Window status" value={pending?'Open':'Opened'}/>
          <Line label="Incoming bids" value={pending
            ?game.incomingBids.filter(bid=>bid.status==='waiting'||bid.status==='countered').length
            :review.incomingBids}/>
          <Note>{review.transferWindowLabel}</Note>
          <Button title="View transfers" secondary id="review-view-transfers" onPress={onViewTransfers}/>
        </Panel>
        {pending&&<Note>Contracts, free agents and AI recruitment are processed when you start the next season.</Note>}
      </>}
    </ScrollView>
    {actionButtons}
  </View>;
}
const styles=StyleSheet.create({
  screen:{flex:1,width:'100%',maxWidth:compact(900),alignSelf:'center',backgroundColor:c.background},
  header:{minHeight:compact(78),paddingHorizontal:colors.space[3],paddingVertical:colors.space[2],
    flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],
    borderBottomLeftRadius:compact(18),borderBottomRightRadius:compact(18)},
  headerCopy:{flex:1,minWidth:0,gap:colors.space[1]},
  eyebrow:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.wide,color:c.mutedForeground},
  title:{fontFamily:'Fraunces_600SemiBold',fontSize:colors.text.lg,lineHeight:colors.lineHeight.large,fontWeight:'700'},
  progressRow:{flexDirection:'row',gap:colors.space[1],paddingHorizontal:colors.space[3],paddingBottom:colors.space[2]},
  progressTrack:{height:compact(4),flex:1,borderRadius:compact(2),backgroundColor:c.border},
  progressDone:{backgroundColor:c.primary},
  scroll:{flex:1,minHeight:0},
  content:{paddingHorizontal:colors.space[2],paddingBottom:colors.space[3],gap:colors.space[2]},
  footer:{padding:colors.space[2],paddingBottom:colors.space[3],borderTopWidth:1,borderColor:c.border,
    backgroundColor:c.background},
  footerRow:{flexDirection:'row',gap:colors.space[2]},
  footerButton:{flex:1},
  error:{paddingTop:colors.space[1],fontSize:colors.text.sm,color:c.destructive},
  tableHeader:{flexDirection:'row',alignItems:'center',paddingVertical:colors.space[1],
    borderBottomWidth:1,borderColor:c.border},
  tableHeading:{fontWeight:'700',color:c.mutedForeground},
  tableRow:{minHeight:compact(34),flexDirection:'row',alignItems:'center',gap:colors.space[1],
    paddingHorizontal:colors.space[1],borderLeftWidth:3,borderLeftColor:'transparent',borderBottomWidth:1,borderColor:c.border},
  promotedRow:{borderLeftColor:c.primary,backgroundColor:c.accent},
  relegatedRow:{borderLeftColor:c.destructive,backgroundColor:c.relegated},
  tablePosition:{width:compact(24),fontSize:colors.text.sm,color:c.mutedForeground,fontVariant:['tabular-nums']},
  tableName:{flex:1,minWidth:0,fontSize:colors.text.sm,color:c.foreground},
  tablePoints:{width:compact(28),textAlign:'right',fontSize:colors.text.sm,fontWeight:'700',color:c.foreground},
  movementLabel:{width:compact(36),textAlign:'right',fontSize:compact(9),fontWeight:'800'},
  promotedText:{color:c.primary},relegatedText:{color:c.destructive},
  sectionLabel:{paddingTop:colors.space[1],fontSize:colors.text.xs,fontWeight:'700',color:c.mutedForeground},
  objectiveTitle:{minHeight:compact(30),flexDirection:'row',alignItems:'center',gap:colors.space[1]},
  objectiveText:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  developmentRow:{minHeight:compact(34),flexDirection:'row',alignItems:'center',justifyContent:'space-between',
    gap:colors.space[2],borderBottomWidth:1,borderColor:c.border},
  developmentName:{flex:1,minWidth:0,fontSize:colors.text.sm,fontWeight:'700'},
  developmentValue:{fontSize:colors.text.sm,fontWeight:'700',fontVariant:['tabular-nums']},
  rule:{height:1,backgroundColor:c.border,marginVertical:colors.space[1]},
  awardGrid:{gap:colors.space[2]},
  awardCard:{padding:colors.space[2],gap:compact(3),borderWidth:1,borderColor:c.border,borderRadius:colors.radius,
    backgroundColor:c.card},
  awardName:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  contractRow:{minHeight:compact(48,44),flexDirection:'row',alignItems:'center',justifyContent:'space-between',
    gap:colors.space[2],borderBottomWidth:1,borderColor:c.border},
  contractCopy:{flex:1,minWidth:0},
  contractName:{fontSize:colors.text.md,fontWeight:'600',color:c.foreground},
  statusText:{fontSize:colors.text.sm,fontWeight:'700'},
});
