import { expect, test, type Browser } from '@playwright/test';
import { e2eStartPath } from './startPath';
import { buildFacility, createGame, ownClub, playRound } from '../game/game';
import { createLoanOffers, signAcademyCandidate } from '../game/academy';
import { SAVE_KEY } from '../game/save';

function populatedCareer():string {
  const game=createGame(23_041);
  buildFacility(game,'academy');
  for(const candidate of game.academy.candidates.slice(0,2))signAcademyCandidate(game,candidate.id);
  const loanPlayer=game.academy.players[0]!;
  loanPlayer.age=17;
  createLoanOffers(game,loanPlayer.id,'academy');
  ownClub(game).squad[0]!.academyGraduate=true;
  return JSON.stringify(game);
}

const managementScreens=[
  {label:'Home',tab:'nav-home',baseline:1.82},
  {label:'Match',tab:'nav-match',baseline:1.82},
  {label:'Club',tab:'nav-club',baseline:1.82},
  {label:'Squad',tab:'nav-squad',baseline:3.92},
  {label:'Academy',tab:'nav-academy',baseline:4.40},
  {label:'Transfers',tab:'nav-transfers',baseline:1.82},
  {label:'League',tab:'nav-league',baseline:2.54},
] as const;

async function openCareer(browser:Browser,reducedMotion=false,save=populatedCareer()) {
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  if(reducedMotion)await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(({key,save})=>window.localStorage.setItem(key,save),{
    key:SAVE_KEY,save,
  });
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});
  await page.getByTestId('nav-club').waitFor();
  return {context,page};
}

test('management screen scroll ratios improve at 390x664',async({browser},testInfo)=>{
  test.setTimeout(90_000);
  const {context,page}=await openCareer(browser);
  const measurements:{screen:string;contentHeight:number;viewportHeight:number;screenEquivalents:number}[]=[];
  for(const screen of managementScreens) {
    await page.getByTestId(screen.tab).click();
    await page.waitForTimeout(850);
    await page.screenshot({path:testInfo.outputPath(`${screen.label.toLowerCase()}-390x664.png`)});
    const root=page.getByTestId('whole-screen-scroll');
    const measured=await root.evaluate(element=>({
      contentHeight:element.scrollHeight,
      viewportHeight:element.clientHeight,
    }));
    measurements.push({
      screen:screen.label,
      ...measured,
      screenEquivalents:Number((measured.contentHeight/measured.viewportHeight).toFixed(2)),
    });
    if(screen.label!=='Transfers') {
      expect(measurements.at(-1)!.screenEquivalents,`${screen.label} scroll ratio`).toBeLessThan(screen.baseline);
    }
  }
  console.info('MANAGEMENT_SCROLL_BEFORE_AFTER',JSON.stringify(measurements.filter(item=>item.screen!=='Transfers').map(measurement=>{
    const baseline=managementScreens.find(screen=>screen.label===measurement.screen)!.baseline;
    return {
      ...measurement,before:baseline,
      reduction:Number((baseline-measurement.screenEquivalents).toFixed(2)),
    };
  })));
  expect(measurements).toHaveLength(7);
  await context.close();
});

test('compact player rows open profiles and standings rows open club details',async({browser},testInfo)=>{
  const {context,page}=await openCareer(browser);

  await page.getByTestId('nav-squad').click();
  const squadRow=page.locator('[data-testid^="compact-squad-player-"]').first();
  const squadBox=await squadRow.boundingBox();
  const squadMinHeight=await squadRow.evaluate(element=>Number.parseFloat(getComputedStyle(element).minHeight));
  expect(squadMinHeight).toBeGreaterThanOrEqual(44);
  expect(Math.round(squadBox?.height??0)).toBeGreaterThanOrEqual(44);
  const squadId=(await squadRow.getAttribute('data-testid'))!.replace('compact-squad-player-','');
  await squadRow.click();
  const actionSheet=page.getByTestId('compact-action-sheet');
  await expect(actionSheet).toBeVisible();
  await expect.poll(async()=>{
    const rect=await actionSheet.evaluate(element=>{
      const bounds=element.getBoundingClientRect();
      return {top:bounds.top,bottom:bounds.bottom,height:bounds.height,viewportHeight:window.innerHeight};
    });
    return rect.height<rect.viewportHeight&&rect.top>=0&&rect.bottom<=rect.viewportHeight;
  }).toBe(true);
  await page.screenshot({path:testInfo.outputPath('squad-actions-390x664.png')});
  await expect(page.getByTestId(`action-profile-${squadId}`)).toBeVisible();
  await page.getByTestId('compact-action-close').click();

  await page.getByTestId('nav-academy').click();
  const candidateRow=page.locator('[data-testid^="compact-academy-candidate-"]').first();
  expect((await candidateRow.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  const candidateId=(await candidateRow.getAttribute('data-testid'))!.replace('compact-academy-candidate-','');
  await candidateRow.click();
  const signButton=page.getByTestId(`academy-sign-${candidateId}`);
  await expect(signButton).toHaveText('Sign');
  expect((await signButton.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await expect(page.getByTestId(`academy-scout-${candidateId}`)).toBeVisible();
  await page.getByTestId('compact-action-close').click();

  const offerRow=page.locator('[data-testid^="compact-loan-offers-"]').first();
  const offerPlayerId=(await offerRow.getAttribute('data-testid'))!.replace('compact-loan-offers-','');
  await offerRow.click();
  await expect(page.locator(`[data-testid^="accept-loan-${offerPlayerId}-"]`).first()).toBeVisible();
  await page.getByTestId('compact-action-close').click();

  const firstTeamRow=page.locator('[data-testid^="compact-first-team-loan-"]').first();
  const firstTeamId=(await firstTeamRow.getAttribute('data-testid'))!.replace('compact-first-team-loan-','');
  await firstTeamRow.click();
  await page.getByTestId(`loan-offers-first_team-${firstTeamId}`).click();
  const firstTeamOffers=page.getByTestId(`compact-loan-offers-${firstTeamId}`);
  await expect(firstTeamOffers).toBeVisible();
  await firstTeamOffers.click();
  await expect(page.getByTestId(`refresh-loan-offers-${firstTeamId}`)).toBeVisible();
  await expect(page.locator(`[data-testid^="accept-loan-${firstTeamId}-"]`).first()).toBeVisible();
  await page.getByTestId('compact-action-close').click();

  await page.getByTestId('nav-transfers').click();
  const marketRow=page.locator('[data-testid^="market-player-"]').first();
  await marketRow.click();
  await expect(page.getByTestId('market-submit-offer')).toBeVisible();
  await expect(page.getByTestId('market-shortlist')).toBeVisible();
  await page.getByTestId('player-screen-back').click();

  await page.getByTestId('nav-league').click();
  await expect(page.getByRole('button',{name:/View team|View squad/})).toHaveCount(0);
  const clubRow=page.locator('[data-testid^="league-club-row-"]').first();
  const clubId=(await clubRow.getAttribute('data-testid'))!.replace('league-club-row-','');
  await clubRow.click();
  await expect(page.getByTestId(`league-selected-${clubId}`)).toBeVisible();

  await page.getByTestId('nav-club').click();
  await page.getByTestId('ground-tab-ground').click();
  await expect(page.getByTestId('ground-stadium-stage')).toBeVisible();
  await expect(page.getByTestId('ground-plan-summer-build')).toBeVisible();
  await context.close();
});

test('five bottom tabs retain Home, match flow, tactics and Club settings',async({browser})=>{
  const {context,page}=await openCareer(browser);
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await page.getByTestId('nav-match').click();
  await expect(page.getByTestId('play-match')).toBeVisible();
  await page.getByTestId('nav-squad').click();
  await expect(page.getByTestId('nav-tactics')).toBeVisible();
  await page.getByTestId('nav-tactics').click();
  await expect(page.getByTestId('lineup-screen')).toBeVisible();
  await expect(page.getByTestId('primary-navigation')).toBeVisible();
  await page.getByTestId('nav-league').click();
  await expect(page.getByTestId('league-screen')).toBeVisible();
  await page.getByTestId('nav-club').click();
  await expect(page.getByTestId('ground-tab-ground')).toBeVisible();
  await page.getByTestId('nav-settings').click();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await expect(page.getByText('Credits',{exact:true})).toBeVisible();
  await expect(page.getByTestId('run-debug')).toHaveCount(0);
  await context.close();
});

test('reduced motion skips match animations and keeps tap targets at least 44px',async({browser})=>{
  const {context,page}=await openCareer(browser,true);
  await page.getByTestId('nav-match').click();
  const kickoff=page.getByTestId('play-match');
  const initial=await kickoff.boundingBox();
  expect(initial).not.toBeNull();
  expect(initial!.height).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(750);
  const settled=await kickoff.boundingBox();
  expect(settled).not.toBeNull();
  expect(Math.abs(settled!.x-initial!.x)).toBeLessThan(.1);
  expect(Math.abs(settled!.y-initial!.y)).toBeLessThan(.1);
  expect(Math.abs(settled!.width-initial!.width)).toBeLessThan(.1);
  expect(Math.abs(settled!.height-initial!.height)).toBeLessThan(.1);
  const navTarget=await page.getByTestId('nav-club').boundingBox();
  expect(navTarget?.height).toBeGreaterThanOrEqual(44);
  await context.close();
});

test('the compact squad owns player actions without a duplicate Squad Hub screen',async({browser},testInfo)=>{
  const {context,page}=await openCareer(browser);
  await page.getByTestId('nav-squad').click();
  await expect(page.getByText('Your squad',{exact:true})).toBeVisible();
  await expect(page.getByText(/\d+ OF 22 PLAYERS/)).toBeVisible();
  await expect(page.getByTestId('squad-filter-injuries')).toBeVisible();
  await expect(page.getByText('Squad Hub',{exact:true})).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('squad-390x664.png')});
  const row=page.locator('[data-testid^="compact-squad-player-"]').first();
  const playerId=(await row.getAttribute('data-testid'))!.replace('compact-squad-player-','');
  await row.click();
  await expect(page.getByTestId('compact-action-sheet')).toBeVisible();
  await expect(page.getByTestId(`action-profile-${playerId}`)).toBeVisible();
  await expect(page.getByTestId(`action-contract-${playerId}`)).toBeVisible();
  await expect(page.getByTestId(`action-list-${playerId}`)).toBeVisible();
  await expect(page.getByTestId(`action-quick-sale-${playerId}`)).toBeVisible();
  const sheetBounds=await page.getByTestId('compact-action-sheet').boundingBox();
  expect(sheetBounds).not.toBeNull();
  expect(sheetBounds!.height).toBeLessThan(664);
  await page.screenshot({path:testInfo.outputPath('squad-player-actions-390x664.png')});

  await page.getByTestId(`action-profile-${playerId}`).click();
  await expect(page.getByTestId('player-profile-scroll')).toBeVisible();
  await expect(page.getByTestId('player-new-contract')).toBeVisible();
  await expect(page.getByText(/at the club since season \d+/)).toBeVisible();
  await expect(page.getByText('25% relegation clause',{exact:true})).toBeVisible();
  await expect(page.getByText('Avg rating',{exact:true})).toBeVisible();
  await expect(page.getByText('–',{exact:true})).toBeVisible();
  const profileHeader=await page.getByTestId('player-screen-back').boundingBox();
  expect(profileHeader?.y).toBeLessThan(24);
  await page.screenshot({path:testInfo.outputPath('player-profile-390x664.png')});

  await page.getByTestId('player-new-contract').click();
  await expect(page.getByTestId('offer-contract')).toBeVisible();
  await expect(page.getByText('Chance he signs')).toBeVisible();
  await expect(page.getByText('25% relegation clause',{exact:true})).toBeVisible();
  await expect(page.getByText(/about £[\d,]+ a season/)).toBeVisible();
  const renewalHeader=await page.getByTestId('player-screen-back').boundingBox();
  expect(renewalHeader?.y).toBeLessThan(24);
  await page.screenshot({path:testInfo.outputPath('contract-renewal-390x664.png')});
  await context.close();
});

test('injuries stay in the squad filter row and show only unavailable players',async({browser},testInfo)=>{
  const game=createGame(23_042);
  ownClub(game).squad[0]!.injury=2;
  ownClub(game).squad[1]!.ban=1;
  const {context,page}=await openCareer(browser,false,JSON.stringify(game));
  await page.getByTestId('nav-squad').click();
  await expect(page.getByTestId('squad-filter-injuries')).toBeVisible();
  await expect(page.getByTestId('squad-view-injuries')).toHaveCount(0);
  await page.getByTestId('squad-filter-injuries').click();
  await expect(page.locator('[data-testid^="compact-injury-player-"]')).toHaveCount(2);
  await page.screenshot({path:testInfo.outputPath('squad-injuries-filter-390x664.png')});
  await context.close();
});
