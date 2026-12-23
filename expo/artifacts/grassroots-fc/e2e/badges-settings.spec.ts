import { expect, test, type Browser } from '@playwright/test';
import { createGame } from '../game/game';
import { SAVE_KEY } from '../game/save';
import { e2eStartPath } from './startPath';

async function openSavedGame(browser:Browser) {
  const context=await browser.newContext({
    viewport:{width:390,height:664},isMobile:true,hasTouch:true,deviceScaleFactor:1,
  });
  const page=await context.newPage();
  await page.addInitScript(({key,save})=>window.localStorage.setItem(key,save),{
    key:SAVE_KEY,save:JSON.stringify(createGame(64_208)),
  });
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});
  await page.getByTestId('nav-club').waitFor();
  return {context,page};
}

test('all four league tables render every club badge emblem',async({browser})=>{
  const {context,page}=await openSavedGame(browser);
  await page.getByTestId('nav-league').click();
  for(const division of [0,1,2,3]) {
    await page.getByTestId(`league-division-${division}`).click();
    const badges=page.locator('[data-testid^="league-club-badge-"]');
    await expect(badges).toHaveCount(8);
    for(const badge of await badges.all()) {
      await expect(badge).toBeVisible();
      const emblem=badge.locator('img');
      await expect(emblem).toHaveCount(1);
      await expect(emblem).toBeVisible();
      await expect(emblem).toHaveAttribute('src',/\S+/);
    }
  }
  await context.close();
});

test('simulation diagnostics stay hidden until the version is tapped seven times',async({browser})=>{
  const {context,page}=await openSavedGame(browser);
  await page.getByTestId('nav-club').click();
  await page.getByTestId('nav-settings').click();
  await expect(page.getByTestId('new-game')).toBeVisible();
  await expect(page.getByTestId('settings-credits')).toBeVisible();
  await expect(page.getByTestId('developer-mode-controls')).toHaveCount(0);
  await expect(page.getByTestId('run-debug')).toHaveCount(0);
  for(let tap=0;tap<7;tap++)await page.getByTestId('settings-version').click();
  await expect(page.getByTestId('developer-mode-toggle')).toBeVisible();
  await page.getByTestId('developer-mode-toggle').click();
  await expect(page.getByTestId('run-debug')).toBeVisible();
  await expect(page.getByText('Run 5,000-game mismatch')).toBeVisible();
  await context.close();
});
