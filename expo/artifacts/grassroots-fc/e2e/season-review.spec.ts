import { expect, test, type Browser } from '@playwright/test';
import { e2eStartPath } from './startPath';
import { createGame, finalizeSeasonReview, ownClub, playRound } from '../game/game';
import { SAVE_KEY } from '../game/save';

function completedCareer():string {
  const game=createGame(73124);
  for(const player of ownClub(game).squad)player.contract.endSeason=game.season;
  for(let round=0;round<14;round++)playRound(game,true);
  finalizeSeasonReview(game);
  return JSON.stringify(game);
}

async function openReview(browser:Browser) {
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  await page.addInitScript(({key,save})=>window.localStorage.setItem(key,save),{
    key:SAVE_KEY,save:completedCareer(),
  });
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});
  await page.getByTestId('season-review-screen').waitFor();
  return {context,page};
}

test('the four-step season review fits a 390×664 viewport and reopens after rollover',async({browser},testInfo)=>{
  test.setTimeout(90_000);
  const {context,page}=await openReview(browser);
  await expect(page.getByText('SEASON 1 REVIEW · 1 OF 4')).toBeVisible();
  await expect(page.getByText('Division Two final table')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('season-review-step-1-390x664.png')});

  await page.getByTestId('season-review-next').click();
  await expect(page.getByText('SEASON 1 REVIEW · 2 OF 4')).toBeVisible();
  await expect(page.getByText('Season money')).toBeVisible();
  await expect(page.getByText('Club Store',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Finished 6th · needed 1st')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('season-review-step-2-390x664.png')});

  await page.getByTestId('season-review-next').click();
  await expect(page.getByText('SEASON 1 REVIEW · 3 OF 4')).toBeVisible();
  await expect(page.getByText('Clean sweep: Player of the Season, Top scorer, Young Player')).toBeVisible();
  await expect(page.getByText('Your Player of the Season')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('season-review-step-3-390x664.png')});

  await page.getByTestId('season-review-next').click();
  await expect(page.getByText('SEASON 1 REVIEW · 4 OF 4')).toBeVisible();
  await expect(page.getByText('Contracts ending this season')).toBeVisible();
  await expect(page.getByRole('button',{name:'Talk'}).first()).toBeVisible();
  await expect(page.getByText('Transfer window')).toBeVisible();
  await page.getByTestId('review-view-transfers').scrollIntoViewIfNeeded();
  await expect(page.getByText('Incoming bids')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('season-review-step-4-390x664.png')});

  await page.getByTestId('season-review-start').click();
  await expect(page.getByTestId('nav-club')).toBeVisible();
  await page.getByTestId('club-last-season-review').click();
  await expect(page.getByText('SEASON 1 REVIEW · 1 OF 4')).toBeVisible();
  await context.close();
});
