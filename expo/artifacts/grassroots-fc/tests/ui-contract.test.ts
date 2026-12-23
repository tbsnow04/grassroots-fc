import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const tacticsSource=readFileSync(new URL('../components/game/SquadPanels.tsx',import.meta.url),'utf8');
const playbackSource=readFileSync(new URL('../components/game/MatchPlayback.tsx',import.meta.url),'utf8');
const timelineSource=readFileSync(new URL('../components/game/MatchPlaybackTimeline.tsx',import.meta.url),'utf8');
const halftimeSource=readFileSync(new URL('../components/game/HalfTimePanel.tsx',import.meta.url),'utf8');
const screenSource=readFileSync(new URL('../app/(tabs)/index.tsx',import.meta.url),'utf8');
const lineupSource=readFileSync(new URL('../components/game/LineupScreen.tsx',import.meta.url),'utf8');
const lineupControlsSource=readFileSync(new URL('../components/game/LineupControls.tsx',import.meta.url),'utf8');
const pitchSource=readFileSync(new URL('../components/game/PitchBoard.tsx',import.meta.url),'utf8');
const colorsSource=readFileSync(new URL('../constants/colors.ts',import.meta.url),'utf8');
const clubSource=readFileSync(new URL('../components/game/ClubPanels.tsx',import.meta.url),'utf8');
const creationSource=readFileSync(new URL('../components/game/ClubCreationWizard.tsx',import.meta.url),'utf8');
const seasonReviewSource=readFileSync(new URL('../components/game/SeasonReviewScreen.tsx',import.meta.url),'utf8');
const academySource=readFileSync(new URL('../components/game/AcademyPanel.tsx',import.meta.url),'utf8');
const playerBadgesSource=readFileSync(new URL('../components/game/playerBadges.ts',import.meta.url),'utf8');
const homeSource=readFileSync(new URL('../components/game/HomeScreen.tsx',import.meta.url),'utf8');
const leagueScreenSource=readFileSync(new URL('../components/game/LeagueScreen.tsx',import.meta.url),'utf8');
const appTextSource=readFileSync(new URL('../components/game/AppText.tsx',import.meta.url),'utf8');

test('lineup opens full-screen with opponent, formation, fit, and auto-pick controls',()=>{
  assert.match(screenSource,/section==='Tactics'/);
  assert.match(screenSource,/<LineupScreen onBack=/);
  assert.match(lineupSource,/<Text style=\{styles\.title\}>Lineup<\/Text>/);
  assert.match(lineupSource,/Next: \{opponent\?\.name/);
  assert.match(lineupControlsSource,/fitLabel/);
  assert.match(lineupControlsSource,/Auto-pick/);
  assert.doesNotMatch(lineupSource,/Best fit for this squad:/);
});

test('live playback keeps a scrollable log of revealed events',()=>{
  assert.match(playbackSource,/<ScrollView style=\{styles\.liveEventScroll\}/);
  assert.match(playbackSource,/Match feed · \{visibleEvents\.length\}/);
  assert.match(playbackSource,/newestPlaybackEvents\(visibleEvents\)\.map/);
});

test('live scoreboard derives its score from revealed events rather than the final result',()=>{
  assert.match(playbackSource,/liveScore\(playbackMatch\.events,playbackMatch\.homeId,visibleEventCount\)/);
  assert.match(playbackSource,/<MatchScoreHeader homeClub=\{homeClub\} awayClub=\{awayClub\} homeGoals=\{score\.homeGoals\}/);
  assert.doesNotMatch(playbackSource,/<Text style=\{styles\.score\}>\{playbackMatch\.homeGoals\}/);
});

test('live clock uses one-minute steps and displays half-time and full-time markers',()=>{
  assert.match(playbackSource,/playbackClockStep\(clock,targetMinute\)/);
  assert.match(playbackSource,/HT · 45′/);
  assert.match(playbackSource,/kicker="FULL TIME" clock="FT · 90′"/);
});

test('full-time summary uses a bounded scroll area and a match timeline',()=>{
  assert.match(playbackSource,/<TimelineView match=\{playbackMatch\}/);
  assert.match(playbackSource,/summaryScroll:\{flex:1,minHeight:0/);
  assert.match(playbackSource,/screen:\{flex:1,minHeight:0/);
  assert.doesNotMatch(playbackSource,/<Text style=\{s\.heading\}>Scorers<\/Text>/);
});

test('yellow and red cards use distinct semantic accents',()=>{
  assert.match(colorsSource,/yellow:/);
  assert.match(playbackSource,/event\.type==='yellow'\?styles\.yellowCard:event\.type==='red'\?styles\.card/);
  assert.match(playbackSource,/yellowCard:\{borderColor:c\.yellow/);
  assert.match(playbackSource,/card:\{borderColor:c\.warning/);
});

test('screen content scrolls independently from the bottom navigation',()=>{
  assert.match(screenSource,/<ScrollView key=\{section\} testID="whole-screen-scroll"/);
  assert.match(screenSource,/styles\.header/);
  assert.match(screenSource,/styles\.managementHero/);
  assert.match(screenSource,/styles\.content/);
  assert.doesNotMatch(screenSource,/styles\.footer/);
  assert.match(screenSource,/screenScrollContent:\{flexGrow:1\}/);
  assert.ok(screenSource.lastIndexOf('<BottomNavigation')>screenSource.lastIndexOf('</ScrollView>'));
});

test('five primary destinations preserve the existing navigation paths',()=>{
  assert.match(screenSource,/testID=\{`nav-\$\{item\.name\.toLowerCase\(\)\}`\}/);
  for(const tab of ['home','squad','match','league','club']) {
    assert.match(screenSource,new RegExp(`name:'${tab[0]!.toUpperCase()+tab.slice(1)}' as Section`));
  }
  assert.match(screenSource,/testID="nav-tactics"/);
  assert.match(screenSource,/testID="nav-settings"/);
  assert.match(screenSource,/onPress=\{\(\)=>onNavigate\('Debug'\)\}/);
  assert.match(screenSource,/Ground','Facilities','Finances/);
  assert.match(screenSource,/const tabs=\[\['Squad','Squad'\],\['Transfers','Transfers'\],\['Academy','Academy'\]\] as const/);
});

test('Home and League use live career data and the shared type styles',()=>{
  assert.match(screenSource,/section==='Home'&&<HomeScreen/);
  assert.match(screenSource,/section==='League'&&<LeagueScreen/);
  assert.match(homeSource,/testID="home-screen"/);
  assert.match(homeSource,/matchdayBudget\(game,/);
  assert.match(homeSource,/Expected attendance|Expected away following/);
  assert.match(homeSource,/Standings record:/);
  assert.match(leagueScreenSource,/testID="league-screen"/);
  assert.match(leagueScreenSource,/W \/ D \/ L = standings totals/);
  assert.match(appTextSource,/Inter_700Bold/);
  assert.match(appTextSource,/tabular-nums/);
  assert.match(appTextSource,/Fraunces_600SemiBold/);
});

test('half-time opens with the first-half summary and exactly two decisions',()=>{
  assert.match(halftimeSource,/HALF-TIME ·/);
  assert.match(halftimeSource,/<MatchTimeline match=\{match\} homePlayers=\{home\.squad\} awayPlayers=\{away\.squad\} halfTimeOnly\/>/);
  assert.match(halftimeSource,/<MatchStatistics match=\{match\} homeName=\{home\.name\} awayName=\{away\.name\}\/>/);
  assert.match(halftimeSource,/title="Tactics & subs" secondary id="halftime-tactics" onPress=\{\(\)=>setShowTactics\(true\)\}/);
  assert.match(halftimeSource,/title="Continue" id="halftime-continue"\s+onPress=\{\(\)=>onContinue\(\{formation:club\.formation,style:club\.style,substitutions:\[\]\}\)\}/);
  assert.doesNotMatch(halftimeSource,/Skip to full time/);
});

test('tactics and substitutions remain available as the alternate half-time path',()=>{
  assert.match(halftimeSource,/<LineupControls prefix="halftime"/);
  assert.match(halftimeSource,/currentTacticalFitLabel/);
  assert.match(halftimeSource,/SUBSTITUTIONS/);
  assert.match(halftimeSource,/engine\.substitutionsUsed\[side\]\+changes\.length\}\/\{MAX_MATCH_SUBSTITUTIONS\} used/);
  assert.match(halftimeSource,/Injury replacements count/);
  assert.match(halftimeSource,/title="Continue" id="halftime-continue-with-changes" onPress=\{\(\)=>onContinue\(choices\)\}/);
  assert.match(halftimeSource,/halftime-back-to-summary/);
});

test('injury notices appear after a match and availability links open Squad details',()=>{
  assert.match(playbackSource,/post-match-injury-notices/);
  assert.match(playbackSource,/event\.type==='injury'&&event\.clubId===game\.ownClubId/);
  assert.match(playbackSource,/<MatchStatistics match=\{playbackMatch\}/);
  assert.match(clubSource,/club-injuries-link/);
  assert.match(clubSource,/onPress=\{onOpenInjuries\}/);
  assert.match(screenSource,/setSquadFilter\('Injuries'\);setSection\('Squad'\)/);
  assert.match(screenSource,/filter=\{squadFilter\} onFilterChange=\{setSquadFilter\}/);
  assert.match(tacticsSource,/filter==='Injuries'/);
  assert.match(tacticsSource,/\['All','GK','DEF','MID','FWD','Injuries'\] as const/);
  assert.match(tacticsSource,/compact-injury-player-\$\{player\.id\}/);
  assert.match(tacticsSource,/player\.injury/);
  assert.match(tacticsSource,/player\.ban/);
  assert.match(tacticsSource,/remaining/);
});

test('a pending match resumes from the saved half-time state',()=>{
  assert.match(screenSource,/pendingRound\?\.stage==='halftime'/);
  assert.match(screenSource,/showPlayback\|\|pendingRound/);
  assert.match(screenSource,/onContinueHalfTime=\{\(choices:HalfTimeChoices\)=>\{\s*setShowPlayback\(true\);/);
  assert.match(playbackSource,/pendingRound\?'Skip to half-time':'Skip to full time'/);
});

test('full-time reports use plain timeline names and the shared aligned statistics layout',()=>{
  assert.match(playbackSource,/<MatchStatistics match=\{playbackMatch\}/);
  assert.match(timelineSource,/export function MatchStatistics/);
  assert.match(timelineSource,/buildMatchStatistics\(match\)/);
  assert.match(timelineSource,/styles\.statsHome/);
  assert.match(timelineSource,/styles\.statsLabel/);
  assert.match(timelineSource,/styles\.statsAway/);
  assert.match(timelineSource,/event:\{gap:compact\(2\),minHeight:compact\(36\),justifyContent:'center'/);
});

test('match ratings use event-derived emoji markers without redundant stat labels',()=>{
  assert.match(playbackSource,/playerEventMarkers\(match,clubId,stat\.playerId\)/);
  assert.match(playbackSource,/player\?formatPlayerName\(player,duplicateIds\)/);
  assert.match(playbackSource,/playerBadgePrefix\(\{/);
  assert.match(playbackSource,/label=\{`\$\{name\}\$\{markers\.length/);
  assert.doesNotMatch(playbackSource,/· \$\{stat\.goals\}G/);
});

test('Academy gem note, player badges and badge explanations use the persisted flags',()=>{
  assert.match(playerBadgesSource,/player\.academyGraduate/);
  assert.match(playerBadgesSource,/player\.wonderkidGem&&player\.wonderkidDiscovered/);
  assert.match(playerBadgesSource,/Academy graduate — promoted from your Youth Academy/);
  assert.match(academySource,/wonderkidScoutNote\(candidate\)/);
  assert.match(academySource,/formatPlayerName\(candidate,duplicateIds\)/);
  assert.match(tacticsSource,/formatPlayerName\(selected,duplicateIds\)/);
  assert.match(tacticsSource,/playerBadgeExplanations\(selected\)/);
  assert.match(pitchSource,/formatPlayerShortName\(selectedPlayer,duplicateIds\)/);
  assert.match(halftimeSource,/<PitchBoard formation=\{formation\}/);
  assert.match(playbackSource,/playerBadgePrefix\(/);
  assert.match(playbackSource,/formatPlayerNamesInText\(buildupLines/);
  assert.match(playbackSource,/formatPlayerNamesInText\(event\.text/);
  assert.match(playbackSource,/markers\.join\(' '\)/);
  assert.match(playerBadgesSource,/⭐ Our scout thinks he could be something special\./);
});

test('Club screen and season review show board-objective progress and rewards',()=>{
  assert.match(clubSource,/Panel title="Board objectives"/);
  assert.match(clubSource,/Current league position/);
  assert.match(clubSource,/game\.objectives\.side\.progress/);
  assert.match(seasonReviewSource,/pending\?'View club':'Close'/);
  assert.match(seasonReviewSource,/season-review-dismiss/);
  assert.match(seasonReviewSource,/objective\.mainCashReward/);
  assert.match(seasonReviewSource,/objective\.sideCashReward/);
});

test('Academy screen exposes candidate decisions, development, promotion and loans',()=>{
  assert.match(screenSource,/section==='Academy'&&<AcademyPanel\/>/);
  assert.match(academySource,/receive the first candidates immediately/);
  assert.match(academySource,/Panel title="Candidates"/);
  assert.match(academySource,/academy-sign-\$\{candidate\.id\}/);
  assert.match(academySource,/academy-scout-\$\{candidate\.id\}/);
  assert.match(academySource,/Panel title="Academy players"/);
  assert.match(academySource,/academy-promote-\$\{player\.id\}/);
  assert.match(academySource,/Panel title="On loan and offers"/);
  assert.match(academySource,/Recent ratings/);
  assert.match(academySource,/loanDestinationName/);
  assert.match(academySource,/non-league/);
});

test('Club screen warns about intake deadlines and the age-19 academy rule',()=>{
  assert.match(clubSource,/Youth Academy notice/);
  assert.match(clubSource,/released when the first match is played/);
  assert.match(clubSource,/Season start is blocked until/);
});

test('Ground screen shows only current and next stadium steps with independent facilities',()=>{
  assert.match(clubSource,/<Panel>/);
  assert.match(clubSource,/testID="ground-stadium-stage"/);
  assert.match(clubSource,/accessibilityLabel=\{`\$\{sceneTitle\}, stage \$\{stage\}`\}/);
  assert.match(clubSource,/ground-hotspot-\$\{item\.id\}/);
  assert.match(clubSource,/progressionCost\(game\.progressIndex\+1\)/);
  assert.doesNotMatch(clubSource,/17-step stadium path/);
  assert.match(screenSource,/ground-tab-\$\{name\.toLowerCase\(\)\}/);
  assert.match(clubSource,/Modal visible=\{sheet==='build'\}/);
  assert.match(clubSource,/Modal visible=\{sheet==='loan'\}/);
  assert.match(clubSource,/game\.facilities\.includes\(facility\.id\)/);
  assert.doesNotMatch(clubSource,/label:'Pitch'|label:'Home end'|label:'Main stand'/);
  assert.match(clubSource,/facility-row-\$\{facility\.id\}/);
  assert.match(clubSource,/ground-plan-summer-build/);
  assert.match(clubSource,/source=\{stadiumImage\(style,nextIndex\+1\)\}/);
  assert.match(clubSource,/source=\{womensGroundImage\(style\)\}/);
  assert.match(screenSource,/section==='Facilities'&&<FacilitiesPanel\/>/);
  assert.match(screenSource,/testID="nav-settings"/);
  assert.match(screenSource,/id="new-game"/);
  assert.match(screenSource,/usesThirdPartyBadgeSymbol\(club\.identity\.badge\.symbol\)/);
  assert.match(screenSource,/Game-icons\.net \(CC BY 3\.0\)/);
});

test('Club tiles use Feather line icons instead of letter placeholders',()=>{
  for(const icon of ['dollar-sign','home','flag','shield']) {
    assert.match(clubSource,new RegExp(`<Feather name="${icon}"`));
  }
  assert.doesNotMatch(clubSource,/<Text style=\{styles\.clubTileIcon\}>[£FBK]<\/Text>/);
});

test('club creation puts badge before kits and exposes only the new emblem picker',()=>{
  assert.match(creationSource,/\{step===2&&<View style=\{styles\.stepContent\}>\s*<Text style=\{styles\.screenTitle\}>Design your badge/);
  assert.match(creationSource,/\{step===3&&<View style=\{styles\.stepContent\}>\s*<Text style=\{styles\.screenTitle\}>Design your kits/);
  assert.match(creationSource,/BADGE_EMBLEMS/);
  assert.match(creationSource,/BADGE_EMBLEM_CATEGORIES/);
  assert.match(creationSource,/initializeHomeKitFromBadge/);
  assert.match(creationSource,/shortsFollowShirt:false/);
  assert.match(creationSource,/socksFollowShirt:false/);
  assert.doesNotMatch(creationSource,/\bSYMBOLS\b/);
  assert.match(creationSource,/groundChoices:\{flexDirection:'row',flexWrap:'wrap'/);
  assert.match(creationSource,/groundChoiceShade/);
});
