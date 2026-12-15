import { expect, test } from '@playwright/test';

test('the seven-step club flow edits the review and starts a saved Division Two career',async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:664});
  await page.goto('/',{waitUntil:'domcontentloaded'});

  await expect(page.getByText('FOUND YOUR CLUB · STEP 1 OF 7')).toBeVisible();
  await expect(page.getByTestId('creation-town-input')).toHaveValue('Ashbrook');
  await page.getByTestId('creation-next-1').click();

  await expect(page.getByText('Design your kits')).toBeVisible();
  await page.getByTestId('creation-kit-away').click();
  await page.getByTestId('creation-pattern-sash').click();
  await page.screenshot({path:testInfo.outputPath('creation-kits-390x664.png')});
  await page.getByTestId('creation-next-2').click();

  await expect(page.getByText('Design your badge')).toBeVisible();
  await page.getByTestId('creation-open-symbol-grid').click();
  await expect(page.getByText('Choose a symbol')).toBeVisible();
  await page.getByTestId('creation-symbol-lion').click();
  await page.getByTestId('creation-badge-shape-roundel').click();
  await page.screenshot({path:testInfo.outputPath('creation-badge-roundel-390x664.png')});
  await page.getByTestId('creation-next-3').click();

  await expect(page.getByText(/Choose your ground/)).toBeVisible();
  await page.getByTestId('creation-ground-parkland').click();
  await page.getByTestId('creation-next-4').click();

  await expect(page.getByText('Pick your local rival')).toBeVisible();
  await expect(page.getByTestId('creation-rival-club-2')).toBeVisible();
  await page.getByTestId('creation-next-5').click();

  await expect(page.getByText('You and your squad')).toBeVisible();
  await page.getByTestId('creation-manager-input').fill('J. Hartley');
  await page.getByTestId('creation-squad-balanced').click();
  await page.getByTestId('creation-next-6').click();

  await expect(page.getByText('Check your club')).toBeVisible();
  await expect(page.getByText('EST. 2026 · DIVISION TWO')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('creation-review-390x664.png')});
  await page.getByTestId('review-ground').click();
  await expect(page.getByText(/Choose your ground/)).toBeVisible();
  await page.getByTestId('creation-next-4').click();
  await page.getByTestId('creation-next-5').click();
  await page.getByTestId('creation-next-6').click();
  await page.getByTestId('creation-found-club').click();

  await expect(page.getByTestId('nav-club')).toBeVisible();
  await expect(page.getByText('Ashbrook Town',{exact:false}).first()).toBeVisible();
  await expect(page.getByText('The Castle',{exact:false}).first()).toBeVisible();
  await page.getByTestId('club-edit-identity').click();
  await expect(page.getByText('Design your kits')).toBeVisible();
  await page.getByTestId('creation-pattern-plain').click();
  await page.getByTestId('identity-edit-next-kits').click();
  await expect(page.getByText('Design your badge')).toBeVisible();
  await page.getByTestId('creation-badge-shape-shield').click();
  await page.getByTestId('identity-edit-save').click();
  await expect(page.getByTestId('nav-club')).toBeVisible();
});
