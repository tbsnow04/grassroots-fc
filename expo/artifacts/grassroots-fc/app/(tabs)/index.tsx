import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import colors, { compact } from '@/constants/colors';
import { useGame } from '@/context/GameContext';
import { beginRoundToHalfTime, finishHalfTimeRound, markHalfTimeReached, startNextSeason } from '@/game/game';
import { getPartialMatchResult } from '@/game/sim';
import type { GameState, HalfTimeChoices, MatchResult } from '@/game/types';
import { ClubPanel, FacilitiesPanel, FinancesPanel, GroundPanel } from '@/components/game/ClubPanels';
import { MatchPlayback } from '@/components/game/MatchPlayback';
import { SquadPanel, TransfersPanel } from '@/components/game/SquadPanels';
import type { SquadFilter } from '@/components/game/SquadPanels';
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
import { ownClub } from '@/game/game';
import { FACILITIES, PROGRESSION } from '@/game/progression';
import { MAX_SQUAD_SIZE } from '@/game/constants';
import { usesThirdPartyBadgeSymbol } from '@/game/clubIdentity';
const sections=['Home','Match','League','Club','Squad','Tactics','Transfers','Academy','Finances','Ground','Facilities','Debug'] as const;
type Section=typeof sections[number];
export default function GameScreen() {
  const {game,ready,error,saveStatus,creationOpen,act,retryLoad,retrySave,beginNewGame,cancelNewGame,newGame,restoreBackup,clearError}=useGame();
  const [section,setSection]=useState<Section>('Home'),[lineupReturnSection,setLineupReturnSection]=useState<Section>('Match');
  const [squadFilter,setSquadFilter]=useState<SquadFilter>('All');
  const [dismissedReviewSeason,setDismissedReviewSeason]=useState<number|null>(null);
  const [showSavedReview,setShowSavedReview]=useState(false);
  const [playerScreen,setPlayerScreen]=useState<{playerId:number;mode:'profile'|'renewal'|'market'}|null>(null);
  const [confirmReset,setConfirmReset]=useState(false),[showPlayback,setShowPlayback]=useState(false),[playbackAtFullTime,setPlaybackAtFullTime]=useState(false);
  const [developerUnlocked,setDeveloperUnlocked]=useState(false),[developerMode,setDeveloperMode]=useState(false);
  const versionTapCount=useRef(0);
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
    if(name==='Squad')setSquadFilter('All');
    setSection(name);
  };
  const openInjuries=()=>{setSquadFilter('Injuries');setSection('Squad');};
  const openEndingContracts=()=>{setSquadFilter('All');setSection('Squad');};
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
  if(ready&&game&&section==='Ground')return <View style={[styles.page,pageInsets]}>
    <GroundPanel developerMode={developerMode}
      header={<ClubSectionHeader section="Ground" theme={theme} onNavigate={navigateSection} overlay/>}/>
    <BottomNavigation section={section} theme={theme} onNavigate={navigateSection}/>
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
        {ready&&game&&(section==='Match'||section==='Squad'||section==='Transfers'||section==='Academy')
          &&<ManagementHeader section={section} game={game}
            theme={theme} onNavigate={navigateSection}/>}
        {section!=='Home'&&section!=='League'&&!['Club','Ground','Facilities','Finances','Debug','Match','Squad','Transfers','Academy'].includes(section)&&<View style={styles.header}>
          <View>
            <Text style={styles.title}>{section}</Text>
            {!!playerClub?.nickname&&<Text style={styles.clubNickname}>“{playerClub.nickname}”</Text>}
          </View>
          {game&&<Text style={s.value}>{money(game.cash)}</Text>}
        </View>}
        {ready&&game&&['Club','Ground','Facilities','Finances','Debug'].includes(section)&&
          <ClubSectionHeader section={section as Section} theme={theme} onNavigate={navigateSection}/>}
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
              <ClubPanel showClubDetails={false} onPlayMatch={()=>{if(act(beginRoundToHalfTime)){setPlaybackAtFullTime(false);setSection('Match');setShowPlayback(true);}}}
              onViewLatestMatch={()=>{setPlaybackAtFullTime(true);setShowPlayback(true);}} onOpenAcademy={()=>setSection('Academy')}
              onOpenInjuries={openInjuries} onOpenEndingContracts={openEndingContracts}
              onOpenSeasonReview={()=>{if(game.lastSeasonReview){if(game.seasonReviewPending)setDismissedReviewSeason(null);else setShowSavedReview(true);}}}
              onEditIdentity={()=>setEditIdentityOpen(true)}/>
          </>}
          {section==='Squad'&&<SquadPanel filter={squadFilter} onFilterChange={setSquadFilter}
            onOpenPlayer={openPlayer} onOpenContract={openContract}/>}
          {section==='Transfers'&&<TransfersPanel onOpenPlayer={openPlayer} onOpenMarketPlayer={openMarketPlayer}
            onOpenContract={openContract}/>}
            {section==='Academy'&&<AcademyPanel/>}
          {section==='League'&&<LeagueScreen/>}
          {section==='Finances'&&<FinancesPanel/>}
            {section==='Ground'&&<GroundPanel/>}
            {section==='Facilities'&&<FacilitiesPanel/>}
          {section==='Debug'&&<>
            <Panel title="Settings">
              <Button title={confirmReset?'Cancel new game':'New game'} secondary onPress={()=>setConfirmReset(!confirmReset)} id="new-game"/>
              {confirmReset&&<>
                <Note>Your current career stays saved until you finish creating a new club. It then remains in recovery.</Note>
                <Button title="Continue: create new club" onPress={()=>{beginNewGame();setConfirmReset(false);}} id="confirm-new-game"/>
              </>}
            </Panel>
            <View testID="settings-credits">
              <Panel title="Credits">
                <Note>Grassroots FC includes 69 club badge emblems.</Note>
                {game.clubs.some(club=>club.identity&&usesThirdPartyBadgeSymbol(club.identity.badge.symbol))&&
                  <Note>Some legacy badge symbols are by Game-icons.net (CC BY 3.0).</Note>}
              </Panel>
            </View>
            <View style={styles.versionFooter}>
              <Pressable testID="settings-version" accessibilityRole="button"
                accessibilityLabel={`Version ${Constants.expoConfig?.version??'1.0.0'}`}
                onPress={()=>{
                  versionTapCount.current+=1;
                  if(versionTapCount.current>=7)setDeveloperUnlocked(true);
                }}
                style={({pressed})=>[styles.versionButton,{opacity:pressed?.65:1}]}>
                <Text style={styles.versionText}>Version {Constants.expoConfig?.version??'1.0.0'}</Text>
              </Pressable>
            </View>
            {developerUnlocked&&<View testID="developer-mode-controls">
              <Button title={`Developer mode ${developerMode?'On':'Off'}`} secondary id="developer-mode-toggle"
                onPress={()=>setDeveloperMode(value=>!value)}/>
              {developerMode&&<DebugPanel/>}
            </View>}
          </>}
        </>}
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
    {name:'Club' as Section,label:'Club',icon:'shield' as const,active:['Club','Ground','Facilities','Finances','Debug'].includes(section)},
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
function ManagementHeader({section,game,theme,onNavigate}:{
  section:'Match'|'Squad'|'Transfers'|'Academy';game:GameState;
  theme:ReturnType<typeof clubTheme>;onNavigate:(section:Section)=>void;
}) {
  const club=ownClub(game);
  const kicker=section==='Squad'?`${club.squad.length} OF ${MAX_SQUAD_SIZE} PLAYERS`
    :section==='Transfers'?'TRANSFER MARKET'
      :section==='Academy'?'YOUTH DEVELOPMENT'
        :`SEASON ${game.season} · MATCHDAY ${Math.min(game.round+1,14)} OF 14`;
  const title=section==='Squad'?'Your squad':section==='Match'?'Matchday':section;
  const tabs=[['Squad','Squad'],['Transfers','Transfers'],['Academy','Academy']] as const;
  return <View style={[styles.managementHero,{backgroundColor:theme.primary}]}>
    <View style={styles.managementTopRow}>
      <Text style={[styles.managementKicker,{color:theme.accent}]}>{kicker}</Text>
      <Text style={styles.managementCash}>{money(game.cash)}</Text>
    </View>
    <View style={styles.managementTitleRow}>
      <Text style={[styles.managementTitle,{color:theme.onPrimary}]}>{title}</Text>
      {section==='Squad'&&<Pressable testID="nav-tactics" accessibilityRole="button"
        onPress={()=>onNavigate('Tactics')} style={styles.managementAction}>
        <Text style={styles.managementActionText}>Tactics</Text>
      </Pressable>}
      {section==='Match'&&<Pressable testID="match-set-lineup" accessibilityRole="button"
        onPress={()=>onNavigate('Tactics')} style={styles.managementAction}>
        <Text style={styles.managementActionText}>Set lineup</Text>
      </Pressable>}
    </View>
    {(section==='Squad'||section==='Transfers'||section==='Academy')&&
      <View style={styles.managementTabs}>
        {tabs.map(([name,label])=><Pressable key={name} testID={name==='Squad'?'nav-squad-roster':`nav-${name.toLowerCase()}`}
          accessibilityRole="button" accessibilityState={{selected:section===name}}
          onPress={()=>onNavigate(name)}
          style={[styles.managementTab,section===name&&{backgroundColor:theme.accent}]}>
          <Text style={[styles.managementTabText,{color:section===name?theme.onAccent:theme.onPrimary}]}>{label}</Text>
        </Pressable>)}
      </View>}
  </View>;
}
function ClubSectionHeader({section,theme,onNavigate,overlay=false}:{
  section:Section;theme:ReturnType<typeof clubTheme>;onNavigate:(section:Section)=>void;overlay?:boolean;
}) {
  const {game}=useGame();
  if(!game)return null;
  const club=ownClub(game),stage=Math.min(game.progressIndex+1,5);
  const screenTitle=section==='Ground'?(PROGRESSION[Math.min(game.progressIndex,4)]?.label??'Ground')
    :section==='Facilities'?'Facilities':section==='Finances'?'Finances'
      :section==='Debug'?'Settings':'Your club';
  const kicker=section==='Ground'
    ?`${(club.groundStyle??'Traditional').toLocaleUpperCase('en-GB')} · STAGE ${stage} OF 5`
    :section==='Facilities'?`${game.facilities.length} OF ${FACILITIES.length} BUILT`
      :section==='Finances'?'CLUB ACCOUNTS':section==='Debug'?'CLUB · SETTINGS':'YOUR CLUB';
  const tabs=[['Club','Club'],['Ground','Ground'],['Facilities','Facilities'],['Finances','Finances']] as const;
  return <View style={[styles.clubAreaHeader,{backgroundColor:overlay?'transparent':theme.primary},overlay&&styles.clubAreaHeaderOverlay]}>
    <View style={styles.clubAreaTitleRow}>
      <View style={styles.clubAreaTitleCopy}>
        <Text style={[styles.clubAreaKicker,{color:theme.accent}]}>{kicker}</Text>
        {!(overlay&&section==='Ground')&&<Text style={styles.clubAreaTitle}>{screenTitle}</Text>}
      </View>
      <Text style={styles.clubAreaCash}>{money(game.cash)}</Text>
      <Pressable testID="nav-settings" accessibilityRole="button" accessibilityLabel="Settings"
        accessibilityState={{selected:section==='Debug'}} onPress={()=>onNavigate('Debug')}
        style={({pressed})=>[styles.settingsEntry,{opacity:pressed?.7:1}]}>
        <Feather name="settings" size={compact(17)} color={section==='Debug'?theme.accent:'#d8dfeb'}/>
      </Pressable>
    </View>
    <View style={styles.clubAreaTabs} accessibilityRole="tablist">
      {tabs.map(([name,label])=><Pressable key={name} testID={`ground-tab-${name.toLowerCase()}`}
        accessibilityRole="tab" accessibilityState={{selected:section===name}}
        onPress={()=>onNavigate(name as Section)}
        style={[styles.clubAreaTab,section===name&&{backgroundColor:theme.accent}]}>
        <Text style={[styles.clubAreaTabText,section===name&&{color:theme.primary}]}>{label}</Text>
      </Pressable>)}
    </View>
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
    managementHero:{marginHorizontal:-compact(8),marginTop:-compact(8),paddingHorizontal:colors.space[3],
      paddingTop:colors.space[3],paddingBottom:colors.space[2],borderBottomLeftRadius:compact(26),borderBottomRightRadius:compact(26),gap:colors.space[1]},
    managementTopRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
    managementKicker:{fontSize:colors.text.xs,fontWeight:'800',letterSpacing:colors.tracking.wide},
    managementCash:{fontSize:colors.text.sm,fontWeight:'700',color:'#ffffff',fontVariant:['tabular-nums']},
    managementTitleRow:{minHeight:compact(42),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
    managementTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:colors.text.display,lineHeight:colors.lineHeight.display,fontWeight:'700'},
    managementAction:{minHeight:44,minWidth:compact(76),paddingHorizontal:colors.space[2],alignItems:'center',justifyContent:'center',
      borderWidth:1,borderColor:'rgba(255,255,255,.35)',borderRadius:colors.radiusLarge,backgroundColor:'rgba(255,255,255,.08)'},
    managementActionText:{fontSize:colors.text.md,fontWeight:'700',color:'#ffffff'},
    managementTabs:{flexDirection:'row',gap:colors.space[1],paddingTop:colors.space[1]},
    managementTab:{minHeight:44,paddingHorizontal:colors.space[2],borderRadius:colors.radiusPill,
      alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,.12)'},
    managementTabText:{fontSize:colors.text.sm,fontWeight:'700'},
    debtNotice:{marginHorizontal:colors.space[3],marginTop:colors.space[1],padding:colors.space[2],borderRadius:colors.radius,backgroundColor:colors.light.warning},
    debtText:{color:colors.light.warningForeground,fontSize:colors.text.md,fontWeight:'600'},
    content:{flexGrow:1,padding:colors.space[2],gap:colors.space[2],paddingBottom:colors.space[3]},
     clubAreaHeader:{paddingHorizontal:compact(16),paddingTop:compact(14),paddingBottom:compact(10),
       borderBottomLeftRadius:compact(22),borderBottomRightRadius:compact(22),gap:compact(8)},
     clubAreaHeaderOverlay:{borderBottomLeftRadius:0,borderBottomRightRadius:0,backgroundColor:'rgba(14,26,48,.2)'},
     clubAreaTitleRow:{minHeight:compact(44),flexDirection:'row',alignItems:'center',gap:compact(8)},
     clubAreaTitleCopy:{flex:1,minWidth:0,gap:compact(1)},
     clubAreaKicker:{fontFamily:'Inter_700Bold',fontSize:compact(9),letterSpacing:.9},
     clubAreaTitle:{fontFamily:'Fraunces_600SemiBold',fontSize:compact(25),fontWeight:'700',color:'#ffffff'},
     clubAreaCash:{fontFamily:'Inter_700Bold',fontSize:compact(12),color:'#ffffff',fontVariant:['tabular-nums']},
     clubAreaTabs:{flexDirection:'row',gap:compact(5)},
     clubAreaTab:{flex:1,minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',
       borderRadius:compact(15),paddingHorizontal:compact(4),backgroundColor:'rgba(255,255,255,.12)'},
     clubAreaTabText:{fontFamily:'Inter_600SemiBold',fontSize:compact(9),color:'#ffffff',textAlign:'center'},
    bottomBar:{minHeight:44,flexDirection:'row',justifyContent:'space-around',alignItems:'center',paddingHorizontal:compact(8),
      paddingBottom:Platform.OS==='web'?34:4},
    bottomTab:{flex:1,minHeight:44,justifyContent:'center',alignItems:'center',gap:compact(3)},
    bottomTabLabel:{fontFamily:'Inter_600SemiBold',fontSize:compact(10)},
    versionFooter:{alignItems:'center'},
    versionButton:{minHeight:44,justifyContent:'center',paddingHorizontal:colors.space[2]},
    versionText:{fontFamily:'Inter_400Regular',fontSize:compact(10),color:colors.light.mutedForeground},
     settingsEntry:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',
       borderRadius:compact(12),backgroundColor:'rgba(255,255,255,.12)'},
});
