import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors, { compact } from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { beginRoundToHalfTime, finishHalfTimeRound, markHalfTimeReached, startNextSeason } from '@/game/game';
import { getPartialMatchResult } from '@/game/sim';
import type { HalfTimeChoices, MatchResult } from '@/game/types';
import { ClubPanel, FinancesPanel, GroundPanel } from '@/components/game/ClubPanels';
import { MatchPlayback } from '@/components/game/MatchPlayback';
import { SquadPanel, TransfersPanel } from '@/components/game/SquadPanels';
import { LineupScreen } from '@/components/game/LineupScreen';
import { DebugPanel } from '@/components/game/DebugPanel';
import { AcademyPanel } from '@/components/game/AcademyPanel';
import { PlayerScreens } from '@/components/game/PlayerScreens';
import { ClubCreationWizard } from '@/components/game/ClubCreationWizard';
import { SeasonReviewScreen } from '@/components/game/SeasonReviewScreen';
import { AppText as Text } from '@/components/game/AppText';
import { Button, money, Note, Panel, s } from '@/components/game/UI';
import { HomeScreen } from '@/components/game/HomeScreen';
import { LeagueScreen } from '@/components/game/LeagueScreen';
import { clubTheme } from '@/components/game/clubTheme';
const sections=['Home','Match','League','Club','Squad','Tactics','Transfers','Academy','Finances','Ground','Debug'] as const;
type Section=typeof sections[number];
export default function GameScreen() {
  const {game,ready,error,saveStatus,creationOpen,act,retryLoad,retrySave,beginNewGame,cancelNewGame,newGame,restoreBackup,clearError}=useGame();
  const [section,setSection]=useState<Section>('Home'),[lineupReturnSection,setLineupReturnSection]=useState<Section>('Match');
  const [squadView,setSquadView]=useState<'squad'|'injuries'>('squad');
  const [transferLanding,setTransferLanding]=useState<'market'|'ending'>('market');
  const [dismissedReviewSeason,setDismissedReviewSeason]=useState<number|null>(null);
  const [showSavedReview,setShowSavedReview]=useState(false);
  const [playerScreen,setPlayerScreen]=useState<{playerId:number;mode:'profile'|'renewal'|'market'}|null>(null);
  const [confirmReset,setConfirmReset]=useState(false),[showPlayback,setShowPlayback]=useState(false),[playbackAtFullTime,setPlaybackAtFullTime]=useState(false);
  const [editIdentityOpen,setEditIdentityOpen]=useState(false);
  const insets=useSafeAreaInsets();
  const pageInsets=Platform.OS==='web'
    ?{paddingTop:'env(safe-area-inset-top, 0px)',paddingBottom:'env(safe-area-inset-bottom, 0px)'}
    :{paddingTop:insets.top,paddingBottom:insets.bottom};
  const playerClub=game?.clubs.find(club=>club.id===game.ownClubId)??null;
  const theme=clubTheme(playerClub);
  if(ready&&creationOpen)return <ClubCreationWizard onCreate={newGame} onCancel={cancelNewGame} canCancel={Boolean(game)}/>;
  if(ready&&game&&editIdentityOpen&&playerClub?.identity)return <ClubCreationWizard
    mode="edit" canCancel initialIdentity={playerClub.identity} displayName={playerClub.name}
    onCancel={()=>setEditIdentityOpen(false)}
    onSaveIdentity={identity=>{
      const saved=act(current=>{
        const club=current.clubs.find(item=>item.id===current.ownClubId);
        if(club)club.identity=identity;
      });
      if(saved)setEditIdentityOpen(false);
    }}/>;
  const navigateSection=(name:Section)=>{
    if(name==='Tactics'&&section!=='Tactics')setLineupReturnSection(section);
    if(name==='Squad')setSquadView('squad');
    if(name==='Transfers')setTransferLanding('market');
    setSection(name);
  };
  const openInjuries=()=>{setSquadView('injuries');setSection('Squad');};
  const openEndingContracts=()=>{setTransferLanding('ending');setSection('Transfers');};
  const openPlayer=(playerId:number)=>setPlayerScreen({playerId,mode:'profile'});
  const openMarketPlayer=(playerId:number)=>setPlayerScreen({playerId,mode:'market'});
  const openContract=(playerId:number)=>setPlayerScreen({playerId,mode:'renewal'});
  const playerOverlay=game&&playerScreen
    ?<PlayerScreens key={`${playerScreen.playerId}-${playerScreen.mode}`} game={game} playerId={playerScreen.playerId}
      mode={playerScreen.mode} onModeChange={mode=>setPlayerScreen(current=>current?{...current,mode}:null)}
      onClose={()=>setPlayerScreen(null)} act={act}/>
    :null;
  const pendingRound=game?.pendingRound??null;
  const pendingHome=pendingRound&&game?game.clubs.find(club=>club.id===pendingRound.match.homeId):undefined;
  const pendingAway=pendingRound&&game?game.clubs.find(club=>club.id===pendingRound.match.awayId):undefined;
  const playbackMatch=pendingRound&&pendingHome&&pendingAway
    ?getPartialMatchResult(pendingHome,pendingAway,pendingRound.match)
    :game?.lastMatch??null;
  if(ready&&game&&playbackMatch&&(showPlayback||pendingRound)) return <View style={[styles.playbackPage,pageInsets]}>
     <View style={styles.playbackContainer}><MatchPlayback game={game} match={playbackMatch} pendingRound={pendingRound}
      onClose={()=>setShowPlayback(false)} startAtFullTime={playbackAtFullTime}
       onOpenPlayer={openPlayer}
      initialHalfTime={pendingRound?.stage==='halftime'} onHalfTimeReached={()=>{act(markHalfTimeReached);}}
       onContinueHalfTime={(choices:HalfTimeChoices)=>{
         setShowPlayback(true);
        let result:MatchResult|null=null;
          const ok=act(next=>{finishHalfTimeRound(next,choices,true);result=next.lastMatch;});
        return ok?result:null;
      }}
     /></View>{playerOverlay}
  </View>;
  const reviewVisible=Boolean(game?.lastSeasonReview&&(
    showSavedReview||(game.seasonReviewPending&&dismissedReviewSeason!==game.season)
  ));
  if(ready&&game&&reviewVisible&&game.lastSeasonReview) return <View style={[styles.page,pageInsets]}>
    <SeasonReviewScreen game={game} review={game.lastSeasonReview} pending={game.seasonReviewPending}
      error={error} onClose={()=>{
        setShowSavedReview(false);
        if(game.seasonReviewPending)setDismissedReviewSeason(game.season);
      }}
      onStartSeason={()=>{
        if(act(startNextSeason)){setShowSavedReview(false);setDismissedReviewSeason(null);setSection('Club');}
      }}
      onOpenPlayer={openContract}
      onViewAcademy={()=>{setShowSavedReview(false);setDismissedReviewSeason(game.season);setSection('Academy');}}
      onViewTransfers={()=>{setShowSavedReview(false);setDismissedReviewSeason(game.season);setSection('Transfers');}}
    />
    {playerOverlay}
  </View>;
  if(ready&&game&&section==='Tactics')return <View style={[styles.page,pageInsets]}>
    <LineupScreen onBack={()=>setSection(lineupReturnSection)} onOpenPlayer={openPlayer}/>
    <BottomNavigation section={section} theme={theme} onNavigate={navigateSection}/>
    {playerOverlay}
  </View>;
  return <View style={[styles.page,pageInsets]}>
    <ScrollView key={section} testID="whole-screen-scroll" style={styles.screenScroll} contentContainerStyle={styles.screenScrollContent} keyboardShouldPersistTaps="handled">
      <View style={styles.container}>
        {section!=='Home'&&section!=='League'&&<View style={styles.header}>
          <View>
            <Text style={styles.title}>{section==='Match'?'Matchday':section==='Club'?'Club':section==='Squad'?'Your squad':section}</Text>
            {!!playerClub?.nickname&&<Text style={styles.clubNickname}>“{playerClub.nickname}”</Text>}
          </View>
          {game&&<Text style={s.value}>{money(game.cash)}</Text>}
        </View>}
        {ready&&game&&(section==='Squad'||section==='Transfers'||section==='Academy')&&
          <View style={styles.navigation}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navContent}>
              {(['Squad','Transfers','Academy'] as const).map(name=><Button key={name}
                title={name} secondary={section!==name} id={name==='Squad'?'nav-squad-roster':`nav-${name.toLowerCase()}`}
                onPress={()=>navigateSection(name)}/>)}
            </ScrollView>
            <Button title="Tactics" secondary id="nav-tactics" onPress={()=>navigateSection('Tactics')}/>
          </View>}
        {ready&&game&&(section==='Club'||section==='Ground'||section==='Finances'||section==='Debug')&&
          <View style={styles.navigation}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.navContent}>
              {(['Club','Ground','Finances'] as const).map(name=><Button key={name}
                title={name} secondary={section!==name} id={name==='Club'?'nav-club-overview':'nav-'+name.toLowerCase()}
                onPress={()=>navigateSection(name)}/>)}
            </ScrollView>
            <Pressable testID="nav-settings" accessibilityRole="button" accessibilityLabel="Settings and debug"
              onPress={()=>navigateSection('Debug')} style={({pressed})=>[styles.settingsEntry,{opacity:pressed?.7:1}]}>
              <Feather name="settings" size={compact(16)} color={section==='Debug'?theme.primary:colors.light.mutedForeground}/>
              <Text style={[styles.settingsLabel,{color:section==='Debug'?theme.primary:colors.light.mutedForeground}]}>Settings</Text>
            </Pressable>
          </View>}
        {ready&&game&&(game.cash<0||game.debtWarning)&&<View style={styles.debtNotice} accessibilityRole="alert">
          <Text style={styles.debtText}>{game.cash<0
            ?`Board warning: club is ${money(Math.abs(game.cash))} in debt. Player purchases and development are frozen until cash is positive.`
            :'Board warning: the club fell below £0 this season. Purchases and development are available again while cash is positive.'}</Text>
        </View>}
        <View style={styles.content}>
        {!!error&&<Panel title={ready?'Action needs attention':'Could not load your game'}>
          <Text style={[s.text,{color:colors.light.destructive}]}>{error}</Text>
          <View style={s.row}>
            <Button title={ready?'Retry saving':'Retry loading'} onPress={ready?retrySave:retryLoad}/>
            {!ready&&<Button title="Restore recovery save" secondary onPress={restoreBackup}/>}
            {ready&&<Button title="Dismiss" secondary onPress={clearError}/>}
          </View>
          {!ready&&<Note>The existing save is preserved. A new game only replaces it after confirmation below.</Note>}
        </Panel>}
        {!ready&&!error&&<ActivityIndicator size="large" color={colors.light.primary}/>}
        {ready&&game&&<>
            {section==='Home'&&<HomeScreen onOpenMatch={()=>navigateSection('Match')} onOpenLeague={()=>navigateSection('League')}
              onOpenClub={()=>navigateSection('Club')} onOpenSquad={openInjuries} onOpenAcademy={()=>navigateSection('Academy')}/>}
            {section==='Club'&&<ClubPanel showMatchPreview={false} onOpenGround={()=>navigateSection('Ground')} onOpenFinances={()=>navigateSection('Finances')} onPlayMatch={()=>{if(act(beginRoundToHalfTime)){setPlaybackAtFullTime(false);setSection('Match');setShowPlayback(true);}}} onViewLatestMatch={()=>{setPlaybackAtFullTime(true);setShowPlayback(true);}} onOpenAcademy={()=>setSection('Academy')} onOpenInjuries={openInjuries} onOpenEndingContracts={openEndingContracts} onOpenSeasonReview={()=>{
              if(game.lastSeasonReview) {
                if(game.seasonReviewPending)setDismissedReviewSeason(null);
                else setShowSavedReview(true);
              }
            }} onEditIdentity={()=>setEditIdentityOpen(true)}/>}
            {section==='Match'&&<>
            <View style={styles.matchActionHeader}>
              <Text style={[styles.matchEyebrow,{color:theme.muted}]}>FIXTURE CENTRE</Text>
              <Button title="Set lineup" secondary id="match-set-lineup" onPress={()=>navigateSection('Tactics')}/>
            </View>
              <ClubPanel showClubDetails={false} onPlayMatch={()=>{if(act(beginRoundToHalfTime)){setPlaybackAtFullTime(false);setSection('Match');setShowPlayback(true);}}}
              onViewLatestMatch={()=>{setPlaybackAtFullTime(true);setShowPlayback(true);}} onOpenAcademy={()=>setSection('Academy')}
              onOpenInjuries={openInjuries} onOpenEndingContracts={openEndingContracts}
              onOpenSeasonReview={()=>{if(game.lastSeasonReview){if(game.seasonReviewPending)setDismissedReviewSeason(null);else setShowSavedReview(true);}}}
              onEditIdentity={()=>setEditIdentityOpen(true)}/>
          </>}
          {section==='Squad'&&<SquadPanel view={squadView} onViewChange={setSquadView} onOpenPlayer={openPlayer}/>}
          {section==='Transfers'&&<TransfersPanel onOpenPlayer={openPlayer} onOpenMarketPlayer={openMarketPlayer}
            onOpenContract={openContract} initialTab={transferLanding==='ending'?'Squad Hub':'Market'}
            initialFilter={transferLanding==='ending'?'Ending':'All'}/>}
            {section==='Academy'&&<AcademyPanel/>}
          {section==='League'&&<LeagueScreen/>}
          {section==='Finances'&&<FinancesPanel/>}
          {section==='Ground'&&<GroundPanel onOpenClub={()=>navigateSection('Club')}
            onOpenFinances={()=>navigateSection('Finances')}/>}
          {section==='Debug'&&<DebugPanel/>}
        </>}
        <View style={styles.footer}>
          <Note>{saveStatus}. Saves are local to this browser or phone, not synced between devices.</Note>
          <Note>Badge symbols by Game-icons.net (CC BY 3.0)</Note>
          {saveStatus.startsWith('Not saved')&&<Button title="Retry save" secondary onPress={retrySave}/>}
          <Button title={confirmReset?'Cancel new game':'New game'} secondary onPress={()=>setConfirmReset(!confirmReset)} id="new-game"/>
          {confirmReset&&<Panel title="Replace this career?">
            <Note>Your current career stays saved until you finish creating a new club. It then remains in recovery.</Note>
            <Button title="Continue: create new club" onPress={()=>{beginNewGame();setConfirmReset(false);}} id="confirm-new-game"/>
          </Panel>}
        </View>
        </View>
      </View>
    </ScrollView>
    {ready&&game&&<BottomNavigation section={section} theme={theme} onNavigate={navigateSection}/>}
    {playerOverlay}
  </View>;
}
function BottomNavigation({section,theme,onNavigate}:{
  section:Section;theme:ReturnType<typeof clubTheme>;onNavigate:(section:Section)=>void;
}) {
  const items=[
    {name:'Home' as Section,label:'Home',icon:'home' as const,active:section==='Home'},
    {name:'Squad' as Section,label:'Squad',icon:'users' as const,active:['Squad','Transfers','Academy','Tactics'].includes(section)},
    {name:'Match' as Section,label:'Match',icon:'play-circle' as const,active:section==='Match'},
    {name:'League' as Section,label:'League',icon:'award' as const,active:section==='League'},
    {name:'Club' as Section,label:'Club',icon:'shield' as const,active:['Club','Ground','Finances','Debug'].includes(section)},
  ];
  return <View testID="primary-navigation" style={[styles.bottomBar,{backgroundColor:theme.primary}]}>
    {items.map(item=><Pressable key={item.name} testID={`nav-${item.name.toLowerCase()}`}
      accessibilityRole="button" accessibilityState={{selected:item.active}} accessibilityLabel={item.label}
      onPress={()=>onNavigate(item.name)}
      style={({pressed})=>[styles.bottomTab,{opacity:pressed?.7:1}]}>
      <Feather name={item.icon} size={compact(20)} color={item.active?theme.accent:'#c3ccdc'}/>
      <Text style={[styles.bottomTabLabel,{color:item.active?theme.accent:'#c3ccdc'}]}>{item.label}</Text>
    </Pressable>)}
  </View>;
}
const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.light.background},
  playbackPage:{flex:1,backgroundColor:colors.light.background},
  playbackContainer:{flex:1,width:'100%',maxWidth:compact(900),alignSelf:'center'},
  screenScroll:{flex:1},screenScrollContent:{flexGrow:1},
  container:{flexGrow:1,width:'100%',maxWidth:compact(900),alignSelf:'center'},
    header:{paddingHorizontal:colors.space[3],paddingVertical:colors.space[2],flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
    title:{fontFamily:'Fraunces_600SemiBold',fontSize:colors.text.xl,fontWeight:'700',color:colors.light.foreground},
    clubNickname:{fontFamily:'Inter_400Regular',fontSize:colors.text.sm,color:colors.light.mutedForeground},
    navigation:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:compact(4),borderBottomWidth:1,borderColor:colors.light.border,paddingBottom:colors.space[1]},
    navContent:{paddingHorizontal:colors.space[1],gap:colors.space[1]},
    debtNotice:{marginHorizontal:colors.space[3],marginTop:colors.space[1],padding:colors.space[2],borderRadius:colors.radius,backgroundColor:colors.light.warning},
    debtText:{color:colors.light.warningForeground,fontSize:colors.text.md,fontWeight:'600'},
    content:{flexGrow:1,padding:colors.space[2],gap:colors.space[2],paddingBottom:colors.space[3]},
    footer:{paddingHorizontal:colors.space[2],paddingVertical:colors.space[2],gap:colors.space[1]},
    bottomBar:{minHeight:44,flexDirection:'row',justifyContent:'space-around',alignItems:'center',paddingHorizontal:compact(8),
      paddingBottom:Platform.OS==='web'?34:4},
    bottomTab:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',gap:compact(3)},
    bottomTabLabel:{fontFamily:'Inter_600SemiBold',fontSize:compact(10)},
    matchActionHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
    matchEyebrow:{fontFamily:'Inter_700Bold',fontSize:compact(11),letterSpacing:.8},
    settingsEntry:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',gap:compact(1)},
    settingsLabel:{fontFamily:'Inter_500Medium',fontSize:compact(8)},
});
