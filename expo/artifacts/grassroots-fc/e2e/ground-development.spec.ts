import { expect, test, type Browser } from '@playwright/test';
import { e2eStartPath } from './startPath';
import { createGame, finalizeSeasonReview, ownClub } from '../game/game';
import type { GroundStyle } from '../game/types';
import { SAVE_KEY } from '../game/save';

function groundSave(style:GroundStyle,summer=false,lastCashChange=100_000,progressIndex=2,cash=1_412_600):string {
  const game=createGame(82_104);
  const club=ownClub(game);
  club.groundStyle=style;
  club.groundName='Brook Lane';
  game.progressIndex=progressIndex;
  game.facilities=['academy','trainingPitch','clubShop','medical','clubOffices','scouting','playerLodge',
    ...(progressIndex>=4?['indoorTraining','clubMuseum']:[])];
  game.shopLevel=progressIndex>=4?3:progressIndex>=3?2:progressIndex>=1?1:0;
  game.cash=cash;
  if(summer) {
    game.round=14;
    for(const league of game.leagues) {
      for(const row of league.table) {
        row.p=14;row.w=14;row.d=0;row.l=0;row.pts=42;
      }
      league.totals.games=56;
    }
    game.totals.games=224;
    finalizeSeasonReview(game);
    game.lastSeasonReview!.cashChange=lastCashChange;
    game.summaries.at(-1)!.totalIncome=2_000_000;
    game.cash=cash;
  }
  return JSON.stringify(game);
}

async function openGround(browser:Browser,save:string,reducedMotion=false) {
  const reviewPending=JSON.parse(save).seasonReviewPending===true;
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  if(reducedMotion)await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(({key,value})=>window.localStorage.setItem(key,value),{
    key:SAVE_KEY,value:save,
  });
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});
  if(reviewPending) {
    await page.getByTestId('season-review-screen').waitFor();
    await page.getByTestId('season-review-dismiss').click();
  }
  await page.getByTestId('nav-club').waitFor();
  await page.getByTestId('nav-club').click();
  await page.getByTestId('ground-tab-ground').click();
  await expect(page.getByTestId('ground-stadium-stage')).toBeVisible();
  await page.waitForTimeout(600);
  return {context,page};
}

test('ground, summer build, loan, and facilities screens match the compact layouts',async({browser},testInfo)=>{
  test.setTimeout(120_000);
  const traditional=await openGround(browser,groundSave('Traditional'));
  await expect(traditional.page.getByTestId('ground-scene-kicker')).toHaveText('TRADITIONAL · STAGE 3 OF 5');
  await expect(traditional.page.getByText('Saved on this device')).toHaveCount(0);
  const stagePhoto=traditional.page.getByTestId('ground-stadium-photo').locator('img');
  await expect(stagePhoto).toHaveCSS('object-fit','contain');
  await stagePhoto.click();
  await expect(traditional.page.getByTestId('stadium-zoom-viewer')).toBeVisible();
  await traditional.page.getByTestId('stadium-zoom-close').click();
  await expect(traditional.page.getByTestId('stadium-zoom-viewer')).toBeHidden();
  await traditional.page.waitForTimeout(150);
  await traditional.page.screenshot({path:testInfo.outputPath('ground-traditional-390x664.png')});
  await expect(traditional.page.getByText('The Grand Ground',{exact:true})).toHaveCount(1);
  await expect(traditional.page.getByTestId('ground-hotspot-main-stand')).toHaveCount(0);
  await expect(traditional.page.getByTestId('ground-hotspot-clubShop')).toHaveCount(0);
  await expect(traditional.page.getByTestId('ground-hotspot-medical')).toHaveCount(0);
  await traditional.page.getByTestId('ground-hotspot-academy').click();
  await expect(traditional.page.getByTestId('ground-hotspot-label-academy')).toBeVisible();
  await expect(traditional.page.getByTestId(/^ground-hotspot-label-/)).toHaveCount(1);
  await traditional.page.getByTestId('ground-hotspot-trainingPitch').click();
  await expect(traditional.page.getByTestId('ground-hotspot-label-academy')).toHaveCount(0);
  await expect(traditional.page.getByTestId('ground-hotspot-label-trainingPitch')).toBeVisible();
  await expect(traditional.page.getByTestId(/^ground-hotspot-label-/)).toHaveCount(1);
  await traditional.page.screenshot({path:testInfo.outputPath('ground-hotspots-selected-390x664.png')});
  await traditional.page.getByTestId('ground-buildings-toggle').click();
  await expect(traditional.page.getByTestId('ground-hotspot-trainingPitch')).toHaveCount(0);
  await traditional.page.getByTestId('ground-buildings-toggle').click();
  await expect(traditional.page.getByTestId('ground-hotspot-trainingPitch')).toBeVisible();
  await traditional.page.getByTestId('ground-tab-finances').click();
  await expect(traditional.page.getByText('This season so far',{exact:true})).toBeVisible();
  await expect(traditional.page.getByText('Projected end-of-season cash',{exact:true})).toBeVisible();
  await expect(traditional.page.getByText('Ground loans',{exact:true})).toBeVisible();
  await traditional.page.screenshot({path:testInfo.outputPath('club-finances-390x664.png'),fullPage:true});
  await traditional.page.getByTestId('ground-tab-club').click();
  await traditional.page.waitForTimeout(450);
  await traditional.page.screenshot({path:testInfo.outputPath('club-overview-390x664.png')});
  await traditional.page.getByTestId('nav-settings').click();
  await expect(traditional.page.getByText('Credits')).toBeVisible();
  await expect(traditional.page.getByTestId('settings-version')).toBeVisible();
  await expect(traditional.page.getByTestId('developer-mode-controls')).toHaveCount(0);
  await traditional.page.screenshot({path:testInfo.outputPath('club-settings-390x664.png')});
  await traditional.page.getByTestId('new-game').click();
  await expect(traditional.page.getByTestId('confirm-new-game')).toBeVisible();
  await traditional.page.screenshot({path:testInfo.outputPath('club-settings-new-game-confirm-390x664.png')});
  await traditional.page.getByTestId('new-game').click();
  for(let tap=0;tap<7;tap++)await traditional.page.getByTestId('settings-version').click();
  await expect(traditional.page.getByTestId('developer-mode-toggle')).toBeVisible();
  await traditional.page.getByTestId('developer-mode-toggle').click();
  await traditional.page.getByTestId('nav-club').click();
  await traditional.page.getByTestId('ground-tab-ground').click();
  await traditional.page.getByTestId('ground-place-dots-toggle').click();
  await expect(traditional.page.getByTestId('ground-position-output')).toContainText('Traditional:');
  const positionOutput=traditional.page.getByTestId('ground-position-output');
  const positionsBefore=await positionOutput.textContent();
  const trainingMarker=traditional.page.getByTestId('ground-hotspot-trainingPitch');
  const markerBefore=await trainingMarker.boundingBox();
  expect(markerBefore).not.toBeNull();
  const markerPoint={
    x:markerBefore!.x+markerBefore!.width/2,
    y:markerBefore!.y+markerBefore!.height/2,
  };
  await traditional.page.mouse.move(markerPoint.x,markerPoint.y);
  await traditional.page.mouse.down();
  await traditional.page.mouse.move(markerPoint.x+24,markerPoint.y+18,{steps:4});
  await traditional.page.mouse.up();
  await expect.poll(()=>positionOutput.textContent()).not.toBe(positionsBefore);
  const markerAfter=await trainingMarker.boundingBox();
  expect(markerAfter).not.toBeNull();
  expect(markerAfter!.x).toBeGreaterThan(markerBefore!.x+12);
  await traditional.page.screenshot({path:testInfo.outputPath('ground-hotspots-positioned-390x664.png')});
  await expect(traditional.page.getByTestId('ground-place-style-hills')).toBeVisible();
  await traditional.page.getByTestId('ground-place-style-hills').click();
  await expect(traditional.page.getByTestId('ground-scene-kicker')).toContainText('HILLS');
  await traditional.page.getByTestId('ground-copy-positions').click();
  await expect(traditional.page.getByTestId('ground-copy-positions')).toContainText(/Copied|Copy positions/);
  await traditional.page.getByTestId('ground-place-dots-toggle').click();
  await traditional.page.getByTestId('nav-settings').click();
  await expect(traditional.page.getByTestId('developer-mode-toggle')).toBeVisible();
  await traditional.page.getByTestId('nav-club').click();
  await traditional.page.getByTestId('ground-tab-ground').click();
  await traditional.page.getByTestId('ground-tab-facilities').click();
  await expect(traditional.page.getByTestId('facility-row-playerLodge')).toBeVisible();
  await traditional.page.screenshot({path:testInfo.outputPath('ground-facilities-390x664.png'),fullPage:true});
  await traditional.page.getByTestId('facility-row-playerLodge').scrollIntoViewIfNeeded();
  await traditional.page.waitForTimeout(300);
  await traditional.page.screenshot({path:testInfo.outputPath('ground-facilities-bottom-390x664.png')});
  await traditional.context.close();

  const coastal=await openGround(browser,groundSave('Coastal'));
  await expect(coastal.page.getByTestId('ground-scene-kicker')).toHaveText('COASTAL · STAGE 3 OF 5');
  await coastal.page.screenshot({path:testInfo.outputPath('ground-coastal-390x664.png')});
  await coastal.context.close();

  const women=await openGround(browser,groundSave('Parkland',true,100_000,4,5_000_000));
  await women.page.getByTestId('ground-plan-summer-build').click();
  await expect(women.page.getByLabel('Parkland ground, stage 6 aerial view')).toBeVisible();
  await women.page.waitForTimeout(600);
  await women.page.screenshot({path:testInfo.outputPath('ground-womens-build-390x664.png'),fullPage:true});
  await women.page.getByTestId('ground-build-full').click();
  await expect(women.page.getByLabel('Parkland ground, stage 6 aerial view')).toBeVisible();
  await expect(women.page.getByTestId('ground-hotspot-womensGround')).toBeVisible();
  await expect(women.page.getByLabel('View women’s ground, 12,000 seats')).toBeVisible();
  await women.page.waitForTimeout(450);
  await women.page.screenshot({path:testInfo.outputPath('ground-womens-390x664.png')});
  await women.context.close();

  const summer=await openGround(browser,groundSave('Traditional',true));
  await summer.page.getByTestId('ground-plan-summer-build').click();
  await expect(summer.page.getByText('Build in the summer')).toBeVisible();
  await expect(summer.page.getByTestId('ground-build-requirement-playerLodge')).toBeVisible();
  await summer.page.waitForTimeout(600);
  await summer.page.screenshot({path:testInfo.outputPath('ground-summer-build-390x664.png'),fullPage:true});
  await summer.page.getByTestId('ground-open-loan').click();
  await expect(summer.page.getByText('APPROVED',{exact:true})).toBeVisible();
  await summer.page.waitForTimeout(600);
  await summer.page.screenshot({path:testInfo.outputPath('ground-loan-approved-390x664.png'),fullPage:true});
  await summer.page.getByTestId('ground-build-loan').click();
  await summer.page.getByTestId('ground-tab-finances').click();
  await expect(summer.page.getByText('Ground loans')).toBeVisible();
  await expect(summer.page.getByText('Annual repayment')).toBeVisible();
  await expect(summer.page.getByText('Payments left')).toBeVisible();
  await summer.page.waitForTimeout(600);
  await summer.page.screenshot({path:testInfo.outputPath('ground-finances-loan-390x664.png'),fullPage:true});
  await summer.context.close();

  const refused=await openGround(browser,groundSave('Traditional',true,-1_000_000));
  await refused.page.getByTestId('ground-plan-summer-build').click();
  await refused.page.getByTestId('ground-open-loan').click();
  await expect(refused.page.getByText('NOT APPROVED')).toBeVisible();
  await expect(refused.page.getByText(/more than 15% of projected income/)).toBeVisible();
  await refused.page.waitForTimeout(600);
  await refused.page.screenshot({path:testInfo.outputPath('ground-loan-refused-390x664.png'),fullPage:true});
  await refused.context.close();
});

test('reduced motion disables the one-time match kickoff pulse',async({browser})=>{
  const {context,page}=await openGround(browser,groundSave('Traditional'),true);
  await page.getByTestId('nav-match').click();
  const pulse=page.getByTestId('play-match').locator('..');
  const before=await pulse.evaluate(element=>getComputedStyle(element).transform);
  await page.waitForTimeout(650);
  const after=await pulse.evaluate(element=>getComputedStyle(element).transform);
  expect(after).toBe(before);
  await context.close();
});
