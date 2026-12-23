import { expect, test, type Browser } from '@playwright/test';
import { e2eStartPath } from './startPath';
import { beginRoundToHalfTime, createGame, playRound } from '../game/game';
import { SAVE_KEY } from '../game/save';

async function openWithSave(browser:Browser,save:string,readyTestId='nav-club') {
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  await page.addInitScript(({key,value})=>window.localStorage.setItem(key,value),{
    key:SAVE_KEY,value:save,
  });
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});
  await page.getByTestId(readyTestId).waitFor();
  return {context,page};
}

test('Home shows the latest three results and a separate news item',async({browser},testInfo)=>{
  const game=createGame(51_204);
  for(let matchday=0;matchday<5;matchday++)playRound(game,true);
  expect(game.recentResults).toHaveLength(3);
  const {context,page}=await openWithSave(browser,JSON.stringify(game));
  await expect(page.getByTestId('home-latest-results')).toBeVisible();
  await expect(page.getByTestId('home-result-row')).toHaveCount(3);
  await expect(page.getByText('Latest news',{exact:true})).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('home-results-news-390x664.png')});
  await context.close();
});

test('live match uses club colours and keeps speed and skip controls',async({browser},testInfo)=>{
  const game=createGame(51_205);
  beginRoundToHalfTime(game);
  const {context,page}=await openWithSave(browser,JSON.stringify(game),'halftime-continue');
  await expect(page.getByTestId('halftime-continue')).toBeVisible();
  await page.getByTestId('halftime-continue').click();
  await expect(page.getByTestId('match-score-header')).toBeVisible();
  await expect(page.getByTestId('live-score')).toBeVisible();
  await expect(page.getByTestId('playback-clock')).toBeVisible();
  await expect(page.getByText(/Match feed ·/)).toBeVisible();
  await expect(page.getByTestId('playback-speed-1')).toBeVisible();
  await expect(page.getByTestId('playback-speed-2')).toBeVisible();
  await expect(page.getByTestId('skip-playback')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('live-match-390x664.png')});
  await context.close();
});

test('finances show a compact season summary, projected cash, and loans',async({browser},testInfo)=>{
  const {context,page}=await openWithSave(browser,JSON.stringify(createGame(51_206)));
  await page.getByTestId('nav-club').click();
  await page.getByTestId('ground-tab-finances').click();
  await expect(page.getByText('This season so far',{exact:true})).toBeVisible();
  for(const label of ['Income','Wages','Other costs','Net','Projected end-of-season cash','Ground loans']) {
    await expect(page.getByText(label,{exact:true})).toBeVisible();
  }
  await expect(page.getByText('Transaction ledger',{exact:true})).toHaveCount(0);
  await expect(page.getByText(/Venue costs scale|income, wages and prizes scale/i)).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('finances-summary-390x664.png')});
  await context.close();
});

test('player-facing schedule labels use Matchday',async({browser})=>{
  const {context,page}=await openWithSave(browser,JSON.stringify(createGame(51_207)));
  await expect(page.getByText(/SEASON 1 · MATCHDAY 1 OF 14/)).toBeVisible();
  await page.getByTestId('nav-league').click();
  await expect(page.getByText('SEASON 1 · MATCHDAY 1 OF 14')).toBeVisible();
  await page.getByTestId('nav-squad').click();
  await page.getByTestId('nav-transfers').click();
  await expect(page.getByText('Summer window open · closes at kick-off on Matchday 1')).toBeVisible();
  await expect(page.getByText(/\bround\b/i)).toHaveCount(0);
  await context.close();
});
