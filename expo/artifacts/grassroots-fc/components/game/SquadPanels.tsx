import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInUp, useReducedMotion } from 'react-native-reanimated';
import { useGame } from '@/context/GameContext';
import colors, { compact } from '@/constants/colors';
import { ownClub } from '@/game/game';
import { startingXI } from '@/game/lineup';
import { ATTRIBUTES, playerValue } from '@/game/players';
import { hasFacility } from '@/game/progression';
import { gameRandom } from '@/game/random';
import { acceptOffer, canSell, changeAskingPrice, listPlayer, quickSellPlayer, toggleShortlist, withdrawListing } from '@/game/transfers';
import { MIN_SQUAD_SIZE } from '@/game/constants';
import { createLoanOffers } from '@/game/academy';
import {
  Button, CompactActionSheet, CompactPlayerRow, MarketPlayerRow, money, Note, Panel, PillChip, SegmentedControl, s,
} from './UI';
import type { CompactAction, CompactDetail } from './UI';
import { duplicateSurnamePlayerIds, formatPlayerName, playerBadgeExplanations } from './playerBadges';
import { ratingBubbleColor } from './lineupUi';
import { AppText as Text } from './AppText';
import { PLAYER_ROLES, renewalDemand } from '@/game/contracts';
import { respondToIncomingBid, submitTransferTerms, transferWindow, transferWindowStatus } from '@/game/transferMarket';
import type { PlayerRole } from '@/game/types';
import type { GameState, Player, TransferBid } from '@/game/types';
export type SquadFilter='All'|'GK'|'DEF'|'MID'|'FWD'|'Injuries';
export function SquadPanel({filter,onFilterChange,onOpenPlayer,onOpenContract}:{
  filter:SquadFilter;onFilterChange:(filter:SquadFilter)=>void;
  onOpenPlayer:(id:number)=>void;onOpenContract:(id:number)=>void;
}) {
  const {game,act}=useGame();const [selectedPlayerId,setSelectedPlayerId]=useState<number|null>(null);
  const [pricePlayerId,setPricePlayerId]=useState<number|null>(null),[priceDraft,setPriceDraft]=useState(0);
  const reduceMotion=useReducedMotion();
  if(!game) return null;
  const club=ownClub(game),starters=startingXI(club).map(p=>p.id);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const unavailable=club.squad.filter(player=>player.injury>0||player.ban>0);
  const selected=club.squad.find(player=>player.id===selectedPlayerId);
  const details:CompactDetail[]=selected?[
    ...playerBadgeExplanations(selected).map((explanation,index)=>({label:`Badge ${index+1}`,value:explanation})),
    ...(selected.injury>0?[{label:'Injury',value:`${selected.injury} ${selected.injury===1?'match':'matches'} remaining`}]:[]),
    ...(selected.ban>0?[{label:'Suspension',value:`${selected.ban} ${selected.ban===1?'match':'matches'} remaining`}]:[]),
    ...ATTRIBUTES.map(attr=>({label:attr[0]!.toUpperCase()+attr.slice(1),value:String(Math.round(selected[attr]))})),
    {label:'Potential',value:hasFacility(game,'scouting')?selected.potential:'Hidden'},
    {label:'Estimated value',value:money(playerValue(selected))},
    {label:'Last five match ratings',value:selected.history.length?selected.history.map(n=>n.toFixed(1)).join(' · '):'No appearances'},
  ]:[];
  const listing=selected&&game.listings.find(item=>item.playerId===selected.id);
  const actions:CompactAction[]=selected?[
    {id:`action-profile-${selected.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(selected.id)},
    {id:`action-contract-${selected.id}`,title:'Offer new contract',secondary:true,onPress:()=>onOpenContract(selected.id)},
    ...(listing
      ?[
        {id:`action-change-price-${selected.id}`,title:'Change asking price',secondary:true,
          hint:`Listed at ${money(listing.askingPrice??playerValue(selected))}`,onPress:()=>{
            setPriceDraft(listing.askingPrice??playerValue(selected));setPricePlayerId(selected.id);
          }},
        {id:`action-unlist-${selected.id}`,title:'Take off the transfer list',secondary:true,
          onPress:()=>act(state=>withdrawListing(state,selected.id))},
      ]
      :[{id:`action-list-${selected.id}`,title:'List for transfer',secondary:true,disabled:!canSell(game,selected),
        onPress:()=>act(state=>listPlayer(state,selected.id,gameRandom(state)))}]),
    ...(selected.age<=21&&!selected.onLoan?[{id:`action-loan-${selected.id}`,title:'Loan out',secondary:true,
      disabled:!transferWindow(game),onPress:()=>act(state=>createLoanOffers(state,selected.id,'first_team'))}]:[]),
    {id:`action-quick-sale-${selected.id}`,title:'Quick sale',
      hint:`60% · ${money(Math.round(playerValue(selected)*.6))} now`,danger:true,
      disabled:!transferWindow(game)||club.squad.length<=MIN_SQUAD_SIZE||selected.onLoan,
      onPress:()=>act(state=>quickSellPlayer(state,selected.id))},
  ]:[];
  const xi=startingXI(club),xiRating=xi.length?Math.round(xi.reduce((sum,p)=>sum+p.overall,0)/xi.length):0;
  const ending=club.squad.filter(player=>player.contract.endSeason<=game.season).length;
  const visiblePlayers=club.squad.filter(player=>filter==='All'||(filter==='Injuries'
    ?player.injury>0||player.ban>0:player.position===filter));
  return <>
    <Panel>
        <View style={styles.squadMetrics}>
          <View style={styles.squadMetric}><Text style={styles.squadMetricValue}>{xiRating}</Text><Text style={styles.metricLabel}>XI rating</Text></View>
          <View style={styles.squadMetric}><Text style={[styles.squadMetricValue,{color:unavailable.length?colors.light.destructive:colors.light.foreground}]}>{unavailable.length}</Text><Text style={styles.metricLabel}>Unavailable</Text></View>
          <View style={styles.squadMetric}><Text style={styles.squadMetricValue}>{ending}</Text><Text style={styles.metricLabel}>Contracts ending</Text></View>
        </View>
        <View style={styles.positionFilters}>{(['All','GK','DEF','MID','FWD','Injuries'] as const).map(position=>
          <Pressable key={position} testID={`squad-filter-${position.toLowerCase()}`} accessibilityRole="button"
            accessibilityState={{selected:filter===position}} onPress={()=>onFilterChange(position)}
            style={[styles.positionFilter,filter===position&&{backgroundColor:colors.light.primary}]}>
            <Text style={[styles.positionFilterText,filter===position&&{color:colors.light.primaryForeground}]}>{position}</Text>
          </Pressable>)}
          <Text style={styles.xiLegend}><Text style={styles.xiDotLegend}>●</Text> XI</Text>
        </View>
        <Note>Tap a player for details and actions. Potential stays hidden until Scouting is built.</Note>
        {!visiblePlayers.length&&<Note>{filter==='Injuries'?'No injuries or suspensions.':'No players match this position.'}</Note>}
        {visiblePlayers.map(player=>{
          const isStarter=starters.includes(player.id);
          const status=player.injury>0?`Injured · ${player.injury} matches`:player.ban>0?`Suspended · ${player.ban} matches`
            :player.academyGraduate?'Academy':player.contract.endSeason<=game.season?'Expiring'
              :player.history.length&&player.history.slice(-3).reduce((a,b)=>a+b,0)/Math.min(3,player.history.length)>=7.2?'In form':'';
          return <Animated.View key={player.id} entering={reduceMotion?undefined:FadeInUp.delay(Math.min(visiblePlayers.indexOf(player)*22,180)).duration(300)}>
          <Pressable testID={filter==='Injuries'?`compact-injury-player-${player.id}`:`compact-squad-player-${player.id}`}
            accessibilityRole="button" accessibilityLabel={`${formatPlayerName(player,duplicateIds)}, ${player.position}, age ${player.age}, ${player.overall} rating${status?`, ${status}`:''}`}
            onPress={()=>setSelectedPlayerId(player.id)} style={styles.squadPlayerRow}>
            <View style={[styles.squadPosition,{backgroundColor:colors.position[player.position]}]}>
              <Text style={[styles.squadPositionText,{color:colors.positionForeground[player.position]}]}>{player.position}</Text>
            </View>
            <View style={styles.squadPlayerCopy}>
              <View style={styles.playerNameRow}><Text numberOfLines={1} style={styles.squadPlayerName}>{formatPlayerName(player,duplicateIds)}</Text>
                {isStarter&&<View style={styles.xiMark}/>}</View>
              <Text numberOfLines={1} style={[styles.squadPlayerMeta,status?{color:player.injury||player.ban?colors.light.destructive:player.contract.endSeason<=game.season?colors.light.yellow:colors.light.primary}:null]}>
                Age {player.age}{status?` · ${status}`:player.age<19?' · Youth prospect':''}
              </Text>
            </View>
            <View style={[styles.squadRating,player.overall>=75&&{backgroundColor:colors.light.primary}]}>
              <Text style={[styles.squadRatingText,player.overall>=75&&{color:colors.light.accent}]}>{player.overall}</Text>
            </View>
          </Pressable></Animated.View>;
        })}
    <CompactActionSheet visible={!!selected} title={selected?formatPlayerName(selected,duplicateIds):'Player'}
      description={selected?`${selected.position} · age ${selected.age} · ${selected.overall} OVR${selected.injury?` · injury ${selected.injury} match(es)`:''}${selected.ban?` · suspension ${selected.ban} match(es)`:''}`:undefined}
      details={details} actions={actions} onClose={()=>setSelectedPlayerId(null)}/>
    </Panel>
    <Modal transparent visible={pricePlayerId!==null} animationType="fade" onRequestClose={()=>setPricePlayerId(null)}>
      <View style={styles.priceBackdrop}>
        <View style={styles.priceCard}>
          <Text style={s.heading}>Change asking price</Text>
          <Text style={styles.priceValue}>{money(priceDraft)}</Text>
          <View style={s.row}>
            <Button title="− £5k" secondary onPress={()=>setPriceDraft(Math.max(500,priceDraft-5000))}/>
            <Button title="+ £5k" secondary onPress={()=>setPriceDraft(priceDraft+5000)}/>
          </View>
          <Button title="Save asking price" id="squad-save-asking-price" onPress={()=>{
            if(pricePlayerId!==null)act(state=>changeAskingPrice(state,pricePlayerId,priceDraft));
            setPricePlayerId(null);
          }}/>
          <Button title="Cancel" secondary onPress={()=>setPricePlayerId(null)}/>
        </View>
      </View>
    </Modal>
  </>;
}
export function TransfersPanel({onOpenPlayer,onOpenMarketPlayer,onOpenContract,initialTab='Market'}:{
  onOpenPlayer:(id:number)=>void;onOpenMarketPlayer:(id:number)=>void;onOpenContract:(id:number)=>void;
  initialTab?:'Market'|'Shortlist'|'Offers';
}) {
  const {game,act}=useGame();
  const [sheet,setSheet]=useState<{
    title:string;description?:string;details:CompactDetail[];actions:CompactAction[];
    actionStyle?:'buttons'|'list';ratingOverall?:number;
  }|null>(null);
  const [tab,setTab]=useState<'Market'|'Shortlist'|'Offers'>(initialTab);
  const [search,setSearch]=useState(''),[position,setPosition]=useState<'All'|'FWD'|'MID'|'DEF'|'GK'>('All');
  const [ageRange,setAgeRange]=useState<'Any'|'15–21'|'22–27'|'28+'>('Any');
  const [maxFee,setMaxFee]=useState<number|null>(null),[endingThisSeason,setEndingThisSeason]=useState(false);
  const [freeAgentsOnly,setFreeAgentsOnly]=useState(false),[sort,setSort]=useState<'Overall'|'Value'|'Age'>('Overall');
  const [pricePlayerId,setPricePlayerId]=useState<number|null>(null),[priceDraft,setPriceDraft]=useState(0);
  if(!game) return null;
  const club=ownClub(game);
  const duplicateIds=duplicateSurnamePlayerIds([...club.squad,...game.academy.players,...game.academy.candidates]);
  const marketDuplicateIds=duplicateSurnamePlayerIds([
    ...club.squad,...game.academy.players,...game.academy.candidates,...game.market.map(item=>item.player),
  ]);
  const listings=game.listings.flatMap(listing=>{
    const player=club.squad.find(item=>item.id===listing.playerId);
    return player?[{listing,player}]:[];
  });
  const offerCount=game.incomingBids.filter(bid=>bid.status==='waiting'||bid.status==='countered').length+
    game.transferBids.filter(bid=>bid.status==='waiting'||bid.status==='countered'||bid.status==='contract talks').length+
    listings.reduce((sum,item)=>sum+item.listing.offers.length,0);
  const openListing=(player:typeof club.squad[number],listing:typeof game.listings[number])=>{
    setSheet({
      title:formatPlayerName(player,duplicateIds),description:'Transfer offer',
      details:[
        {label:'Asking price',value:money(listing.askingPrice??playerValue(player))},
        {label:'Offers received',value:`${listing.offers.length}/${listing.maxOffers}`},
        ...(!listing.offers.length?[{label:'Next step',value:'Play a match to advance interest.'}]:[]),
      ],
      actions:[
        {id:`offers-profile-${player.id}`,title:'View profile and stats',onPress:()=>onOpenPlayer(player.id)},
        {id:`offers-price-${player.id}`,title:'Change asking price',secondary:true,onPress:()=>{
          setPriceDraft(listing.askingPrice??playerValue(player));setPricePlayerId(player.id);
        }},
        {id:`offers-withdraw-${player.id}`,title:'Take off the transfer list',secondary:true,
          onPress:()=>act(state=>withdrawListing(state,player.id))},
        ...listing.offers.map(offer=>({
          id:`action-accept-offer-${offer.id}`,
          title:`Accept ${game.clubs.find(c=>c.id===offer.clubId)?.name??'Club'} · ${money(offer.amount)}`,
          disabled:!canSell(game,player),onPress:()=>act(state=>acceptOffer(state,player.id,offer.id)),
        })),
      ],
    });
  };
  const marketRows=tab==='Shortlist'?game.market.filter(item=>game.shortlist.includes(item.player.id)):game.market;
  const query=search.trim().toLocaleLowerCase();
  const displayedMarketRows=marketRows.filter(item=>{
    const {player,price,clubId}=item;
    const clubName=game.clubs.find(candidate=>candidate.id===clubId)?.name??'Free agent';
    const matchesAge=ageRange==='Any'||(ageRange==='15–21'?player.age<=21
      :ageRange==='22–27'?player.age>=22&&player.age<=27:player.age>=28);
    return (position==='All'||player.position===position)&&matchesAge
      &&(maxFee===null||price<=maxFee)
      &&(!endingThisSeason||player.contract.endSeason===game.season)
      &&(!freeAgentsOnly||!clubId)
      &&(!query||player.name.toLocaleLowerCase().includes(query)||clubName.toLocaleLowerCase().includes(query));
  }).sort((a,b)=>sort==='Overall'?b.player.overall-a.player.overall
    :sort==='Value'?playerValue(b.player)-playerValue(a.player):a.player.age-b.player.age);
  const positions=['All','FWD','MID','DEF','GK'] as const;
  const nextPosition=()=>setPosition(positions[(positions.indexOf(position)+1)%positions.length]!);
  const nextAgeRange=()=>setAgeRange(ageRange==='Any'?'15–21':ageRange==='15–21'?'22–27':ageRange==='22–27'?'28+':'Any');
  const nextMaxFee=()=>setMaxFee(maxFee===null?150_000:maxFee===150_000?50_000:maxFee===50_000?500_000:null);
  const nextFeeLabel=maxFee===null?'Max fee: any':`Max fee ${money(maxFee)}`;
  return <>
    <View style={styles.transfersHeader}>
      <Text testID="transfers-title" style={styles.transfersTitle}>Transfers</Text>
    </View>
    <View style={styles.windowBanner} accessibilityRole="text">
      <Text style={styles.windowBannerText}>{transferWindowStatus(game)}</Text>
    </View>
    <SegmentedControl id="transfers-tab" options={[
      {value:'Market',label:'Market'},
      {value:'Shortlist',label:'Shortlist'},
      {value:'Offers',label:`Offers (${offerCount})`},
    ]} value={tab} onChange={value=>setTab(value as typeof tab)}/>
    {tab==='Market'||tab==='Shortlist'?<>
      {tab==='Market'&&<>
        <KeyboardAvoidingView behavior={Platform.OS==='web'?undefined:'padding'} keyboardVerticalOffset={0}>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput value={search} onChangeText={setSearch} placeholder="Search players or clubs"
              placeholderTextColor={colors.light.mutedForeground} accessibilityLabel="Search players or clubs"
              testID="market-search" returnKeyType="search" style={styles.searchInput}/>
          </View>
        </KeyboardAvoidingView>
        <View style={styles.marketFilters}>
          <PillChip title={position==='All'?'Position: any':position} selected={position!=='All'}
            id="market-position-filter" hint="Tap to cycle through all positions, forwards, midfielders, defenders, and goalkeepers."
            onPress={nextPosition}/>
          <PillChip title={`Age: ${ageRange}`} selected={ageRange!=='Any'} id="market-age-filter" onPress={nextAgeRange}/>
          <PillChip title={nextFeeLabel} selected={maxFee!==null} id="market-fee-filter" onPress={nextMaxFee}/>
          <PillChip title="Contract ending" selected={endingThisSeason} id="market-expiring-filter"
            onPress={()=>setEndingThisSeason(!endingThisSeason)}/>
          <PillChip title="Free agents" selected={freeAgentsOnly} id="market-free-agents-filter"
            onPress={()=>setFreeAgentsOnly(!freeAgentsOnly)}/>
        </View>
        <View style={styles.marketMeta}>
          <Text style={s.note}>{displayedMarketRows.length} {position==='All'?'players':`${position.toLowerCase()}s`}</Text>
          <View style={styles.sortOptions}>{(['Overall','Value','Age'] as const).map(value=>
            <PillChip key={value} title={value} selected={sort===value} id={`market-sort-${value.toLowerCase()}`}
              onPress={()=>setSort(value)}/>)}</View>
        </View>
      </>}
      {tab==='Shortlist'&&<Text style={s.note}>Players you have shortlisted.</Text>}
      {!displayedMarketRows.length
        ?<Note>{tab==='Shortlist'?'Your shortlist is empty.':'No players match these filters.'}</Note>
        :<View style={styles.marketList}>{displayedMarketRows.map(({player,price,clubId})=>{
          const clubName=game.clubs.find(candidate=>candidate.id===clubId)?.name??'Free agent';
          const expiring=player.contract.endSeason===game.season;
          return <MarketPlayerRow key={`${clubId??'free'}-${player.id}`} id={`market-player-${player.id}`}
            name={formatPlayerName(player,marketDuplicateIds)} position={player.position} age={player.age}
            overall={player.overall} price={price}
            contract={clubId?(expiring?'Expiring':`Until ${player.contract.endSeason}`):'No club'}
            statusTone={expiring?'amber':'muted'} club={clubName} onPress={()=>onOpenMarketPlayer(player.id)}/>;
        })}</View>}
    </>:null}
    {tab==='Offers'?<View style={styles.activityContent}>
      <Text style={styles.offerSectionLabel}>BIDS FOR YOUR PLAYERS</Text>
      {!game.incomingBids.length&&<Note>No bids received.</Note>}
      {game.incomingBids.slice(-10).reverse().map(bid=>{
        const player=game.clubs.flatMap(item=>item.squad).find(item=>item.id===bid.playerId)
          ??game.freeAgents.find(item=>item.id===bid.playerId);
        const buyer=game.clubs.find(item=>item.id===bid.clubId);
        if(!player)return null;
        const counterAmount=Math.round(playerValue(player)*1.2/500)*500;
        const comparisonAmount=bid.counterAmount??bid.amount;
        const valueDifference=comparisonAmount-playerValue(player);
        return <View key={bid.id} style={styles.bidCard}>
          <Text style={styles.bidTitle}>{buyer?.name??'Club'} want {formatPlayerName(player,duplicateIds)}</Text>
          <Text style={s.note}>{player.position} · {player.age} · {player.overall} overall · value {money(playerValue(player))} · contract until S{player.contract.endSeason}</Text>
          <Text style={styles.bidAmount}>{money(bid.counterAmount??bid.amount)}</Text>
          <Text style={s.note}>{money(Math.abs(valueDifference))} {valueDifference>=0?'above':'below'} value</Text>
          <Text style={styles.bidStatus}>{bid.status==='waiting'?'Reply before the next matchday':bid.status==='countered'
            ?'Counter sent · waiting for a reply':bid.status==='accepted'?'Transfer agreed':bid.status==='expired'
              ?'Bid expired':bid.status==='rejected'?'Bid rejected':'Bid closed'}</Text>
          {bid.status==='waiting'&&<View style={s.row}>
            <Button title="Accept" id={`incoming-accept-${bid.id}`} disabled={club.squad.length<=MIN_SQUAD_SIZE} onPress={()=>
              act(state=>respondToIncomingBid(state,bid.id,'accept'))}/>
            <Button title={`Counter · ${money(counterAmount)}`} secondary disabled={club.squad.length<=MIN_SQUAD_SIZE}
              id={`incoming-counter-${bid.id}`}
              onPress={()=>act(state=>respondToIncomingBid(state,bid.id,'counter',counterAmount))}/>
            <Button title="Reject" secondary id={`incoming-reject-${bid.id}`}
              onPress={()=>act(state=>respondToIncomingBid(state,bid.id,'reject'))}/>
          </View>}
        </View>;
      })}
      <Text style={styles.offerSectionLabel}>YOUR BIDS</Text>
      {!game.transferBids.length&&<Note>No offers sent.</Note>}
      {game.transferBids.slice(-10).reverse().map(bid=>{
        const player=game.market.find(item=>item.player.id===bid.playerId)?.player
          ??game.clubs.flatMap(item=>item.squad).find(item=>item.id===bid.playerId)
          ??game.freeAgents.find(item=>item.id===bid.playerId);
        const seller=game.clubs.find(item=>item.id===bid.clubId);
        return <View key={bid.id} style={styles.bidCard}>
          <Text style={styles.bidTitle}>{player?formatPlayerName(player,marketDuplicateIds):'Player'} · {seller?.name??'Club'}</Text>
          <Text style={s.note}>Offer {money(bid.amount)} · attempt {bid.attempt} of 3</Text>
          <Text style={styles.bidStatus}>{bid.status==='waiting'?'Waiting for club reply':bid.status==='countered'
            ?`Countered at ${money(bid.counterAmount??0)}`:bid.status==='contract talks'?'Agree personal terms'
              :bid.status==='completed'?'Transfer complete':bid.status==='collapsed'?'Deal collapsed'
                :bid.status==='expired'?'Offer expired':'Offer rejected'}</Text>
          {bid.status==='countered'&&player&&<Button title={`Make offer · ${money(bid.counterAmount??0)}`}
            id={`resubmit-transfer-${bid.id}`} onPress={()=>onOpenMarketPlayer(player.id)}/>}
          {bid.status==='contract talks'&&player&&<TransferTermsForm bid={bid} player={player} division={game.division} act={act}/>}
        </View>;
      })}
      {game.preContracts.filter(item=>item.fromClubId===game.ownClubId).map(entry=>{
        const player=club.squad.find(item=>item.id===entry.playerId);
        const buyer=game.clubs.find(item=>item.id===entry.toClubId);
        return player?<View key={`precontract-${entry.playerId}`} style={styles.preContractNotice}>
          <Text style={styles.bidTitle}>{formatPlayerName(player,duplicateIds)} has agreed to join {buyer?.name??'another club'} for free next season.</Text>
        </View>:null;
      })}
      {listings.map(({player,listing})=><CompactPlayerRow key={player.id} id={`compact-listed-player-${player.id}`}
        name={formatPlayerName(player,duplicateIds)} position={player.position} age={player.age} overall={player.overall}
        status={`Listed · ${money(listing.askingPrice??playerValue(player))} · ${listing.offers.length}/${listing.maxOffers} offers`}
        onPress={()=>openListing(player,listing)}/>)}
    </View>:null}
    <CompactActionSheet visible={!!sheet} title={sheet?.title??'Player'}
      description={sheet?.description} details={sheet?.details} actions={sheet?.actions??[]}
      actionStyle={sheet?.actionStyle} ratingOverall={sheet?.ratingOverall}
      onClose={()=>setSheet(null)}/>
    <Modal transparent visible={pricePlayerId!==null} animationType="fade" onRequestClose={()=>setPricePlayerId(null)}>
      <View style={styles.priceBackdrop}>
        <View style={styles.priceCard}>
          <Text style={s.heading}>Change asking price</Text>
          <Text style={styles.priceValue}>{money(priceDraft)}</Text>
          <View style={s.row}>
            <Button title="− £5k" secondary onPress={()=>setPriceDraft(Math.max(500,priceDraft-5000))}/>
            <Button title="+ £5k" secondary onPress={()=>setPriceDraft(priceDraft+5000)}/>
          </View>
          <Button title="Save asking price" id="save-asking-price" onPress={()=>{
            if(pricePlayerId!==null)act(state=>changeAskingPrice(state,pricePlayerId,priceDraft));
            setPricePlayerId(null);
          }}/>
          <Button title="Cancel" secondary onPress={()=>setPricePlayerId(null)}/>
        </View>
      </View>
    </Modal>
  </>;
}
function TransferTermsForm({bid,player,division,act}:{bid:TransferBid;player:Player;division:number;act:(change:(game:GameState)=>void)=>boolean}) {
  const demand=renewalDemand(player,division);
  const [wage,setWage]=useState(demand.weeklyWage),[length,setLength]=useState(demand.length);
  const [role,setRole]=useState<PlayerRole>(demand.role),[feedback,setFeedback]=useState('');
  const submit=()=>{
    const result:{value?:{accepted:boolean;chance:number;closed:boolean}}={};
    const ok=act(game=>{result.value=submitTransferTerms(game,bid.id,{weeklyWage:wage,length,role});});
    if(ok&&result.value)setFeedback(result.value.accepted?'Player accepted the terms. Transfer completed.'
      :result.value.closed?'Offer too low · talks closed until next season.':`Rejected · ${Math.max(0,3-(bid.termsAttempts??0)-1)} attempts remain.`);
  };
  return <View style={styles.termsForm}>
    <Text style={styles.offerSectionLabel}>CONTRACT TALKS</Text>
    <Text style={s.note}>Player wants {money(demand.weeklyWage)}/wk · {demand.length} years · {demand.role}</Text>
    <Text style={s.note}>25% relegation clause</Text>
    <View style={s.row}>
      <Button title="− £100" secondary onPress={()=>setWage(Math.max(0,wage-100))}/>
      <Text style={styles.termsWage}>{money(wage)}/wk</Text>
      <Button title="+ £100" secondary onPress={()=>setWage(wage+100)}/>
    </View>
    <View style={s.row}>{[1,2,3,4,5].map(years=><PillChip key={years} title={`${years} yr`}
      selected={length===years} id={`terms-length-${bid.id}-${years}`} onPress={()=>setLength(years)}/>)}</View>
    <View style={s.row}>{PLAYER_ROLES.map(item=><PillChip key={item} title={item} selected={role===item}
      id={`terms-role-${bid.id}-${item.toLowerCase().replaceAll(' ','-')}`} onPress={()=>setRole(item)}/>)}</View>
    {!!feedback&&<Text accessibilityLiveRegion="polite" style={styles.termsFeedback}>{feedback}</Text>}
    <Button title={`Offer terms · ${bid.termsAttempts??0}/3`} id={`transfer-terms-${bid.id}`}
      disabled={Boolean(bid.termsClosed)||(bid.termsAttempts??0)>=3} onPress={submit}/>
  </View>;
}
const styles=StyleSheet.create({
  squadMetrics:{flexDirection:'row',gap:compact(6)},
  squadMetric:{flex:1,minWidth:0,minHeight:compact(62),justifyContent:'center',paddingHorizontal:compact(10),paddingVertical:compact(7),backgroundColor:colors.light.card,borderWidth:1,borderColor:colors.light.border,borderRadius:compact(14)},
  squadMetricValue:{fontSize:compact(22),fontWeight:'800',color:colors.light.foreground,fontVariant:['tabular-nums']},
  metricLabel:{fontSize:compact(11),fontWeight:'600',color:colors.light.mutedForeground},
  positionFilters:{flexDirection:'row',alignItems:'center',gap:compact(5)},
  positionFilter:{minWidth:44,minHeight:44,paddingHorizontal:compact(10),justifyContent:'center',alignItems:'center',borderRadius:compact(22),backgroundColor:colors.light.card,borderWidth:1,borderColor:colors.light.border},
  positionFilterText:{fontSize:compact(12),fontWeight:'700',color:colors.light.foreground},
  xiLegend:{marginLeft:'auto',fontSize:compact(11),fontWeight:'700',color:colors.light.mutedForeground},
  xiDotLegend:{color:colors.light.accent,fontSize:compact(12)},
  xiMark:{width:compact(7),height:compact(7),borderRadius:compact(4),backgroundColor:colors.light.accent},
  squadPlayerRow:{minHeight:44,flexDirection:'row',alignItems:'center',gap:compact(10),paddingHorizontal:compact(6),borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.light.border},
  squadPosition:{width:compact(38),height:compact(28),borderRadius:compact(8),alignItems:'center',justifyContent:'center'},
  squadPositionText:{fontSize:compact(10),fontWeight:'800'},
  squadPlayerCopy:{flex:1,minWidth:0,gap:compact(2)},
  playerNameRow:{flexDirection:'row',alignItems:'center',gap:compact(7)},
  squadPlayerName:{flexShrink:1,fontSize:compact(14),fontWeight:'700',color:colors.light.foreground},
  squadPlayerMeta:{fontSize:compact(11),color:colors.light.mutedForeground},
  squadRating:{width:compact(42),height:compact(42),borderRadius:compact(12),alignItems:'center',justifyContent:'center',backgroundColor:'#eef0f5'},
  squadRatingText:{fontSize:compact(16),fontWeight:'800',color:colors.light.primary,fontVariant:['tabular-nums']},
  transfersHeader:{minHeight:compact(36),flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  transfersTitle:{fontSize:colors.text.lg,fontWeight:'800',color:colors.light.foreground},
  cashLabel:{fontSize:colors.text.sm,color:colors.light.mutedForeground},
  cashValue:{fontWeight:'700',color:colors.light.foreground},
  priceBackdrop:{position:'absolute',top:0,right:0,bottom:0,left:0,flex:1,justifyContent:'center',padding:colors.space[3],backgroundColor:colors.light.shadow},
  priceCard:{width:'100%',maxWidth:compact(420),alignSelf:'center',backgroundColor:colors.light.card,borderRadius:colors.radiusLarge,
    padding:colors.space[3],gap:colors.space[2]},
  priceValue:{fontSize:colors.text.xl,fontWeight:'800',textAlign:'center',color:colors.light.foreground},
  windowBanner:{padding:colors.space[2],borderRadius:colors.radiusLarge,backgroundColor:colors.light.accent},
  windowBannerText:{fontSize:colors.text.md,fontWeight:'600',color:colors.light.accentForeground},
  searchBox:{minHeight:44,flexDirection:'row',alignItems:'center',gap:colors.space[1],paddingHorizontal:colors.space[2],
    backgroundColor:colors.light.card,borderWidth:1,borderColor:colors.light.border,borderRadius:colors.radiusLarge},
  searchIcon:{fontSize:colors.text.xl,color:colors.light.mutedForeground},
  searchInput:{flex:1,height:'100%',fontSize:colors.text.md,color:colors.light.foreground},
  marketFilters:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:colors.space[1],paddingVertical:colors.space[1]},
  marketMeta:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[1]},
  sortOptions:{flexDirection:'row',gap:colors.space[1]},
  marketList:{backgroundColor:colors.light.card,borderWidth:1,borderColor:colors.light.border,
    borderRadius:colors.radiusLarge,paddingHorizontal:colors.space[1],overflow:'hidden'},
  offerSectionLabel:{paddingTop:colors.space[1],fontSize:colors.text.xs,fontWeight:'700',
    letterSpacing:colors.tracking.compact,color:colors.light.mutedForeground},
  bidCard:{padding:colors.space[2],gap:colors.space[1],borderWidth:1,borderColor:colors.light.border,
    borderRadius:colors.radiusLarge,backgroundColor:colors.light.card},
  activityContent:{gap:colors.space[2]},
  bidTitle:{fontSize:colors.text.md,fontWeight:'700',color:colors.light.foreground},
  bidAmount:{fontSize:colors.text.xl,fontWeight:'800',color:colors.light.foreground},
  bidStatus:{fontSize:colors.text.sm,fontWeight:'600',color:colors.light.primary},
  preContractNotice:{padding:colors.space[2],backgroundColor:colors.light.warning,borderRadius:colors.radius},
  termsForm:{padding:colors.space[2],gap:colors.space[1],borderTopWidth:1,borderColor:colors.light.border},
  termsWage:{flex:1,textAlign:'center',fontSize:colors.text.md,fontWeight:'700',color:colors.light.foreground},
  termsFeedback:{fontSize:colors.text.sm,fontWeight:'600',color:colors.light.primary},
});
