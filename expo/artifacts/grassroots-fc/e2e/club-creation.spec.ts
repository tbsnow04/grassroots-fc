import { expect, test } from '@playwright/test';
import { e2eStartPath } from './startPath';

test('the eight-step club flow edits the review and starts a saved Division Two career',async({page},testInfo)=>{
  test.setTimeout(90_000);
  let releaseCanvasKit=()=>{};
  const canvasKitGate=new Promise<void>(resolve=>{releaseCanvasKit=resolve;});
  let canvasKitRequested=false;
  await page.route('**/canvaskit.wasm',async route=>{
    canvasKitRequested=true;
    await canvasKitGate;
    await route.continue();
  });
  await page.setViewportSize({width:390,height:664});
  await page.goto(e2eStartPath,{waitUntil:'domcontentloaded'});

  await expect(page.getByText('FOUND YOUR CLUB · STEP 1 OF 8')).toBeVisible({timeout:20_000});
  await expect(page.getByTestId('creation-town-input')).toHaveValue('Ashbrook');
  await page.screenshot({path:testInfo.outputPath('creation-town-390x664.png')});
  await page.getByTestId('creation-next-1').click();

  await expect(page.getByText('Design your badge')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('creation-badge-emblems-390x664.png')});
  await page.getByTestId('creation-quick-emblem-lion-rampant').click();
  await page.screenshot({path:testInfo.outputPath('creation-badge-lion-rampant-390x664.png')});
  await page.getByTestId('creation-open-emblem-grid').click();
  await page.getByTestId('creation-emblem-category-animals').click();
  await expect(page.getByTestId('creation-emblem-lion-head')).toBeVisible();
  await page.getByTestId('creation-emblem-category-places').click();
  await expect(page.getByTestId('creation-emblem-city-gate')).toBeVisible();
  await page.getByTestId('creation-emblem-category-symbols').click();
  await page.getByTestId('creation-emblem-compass-star').click();
  await page.screenshot({path:testInfo.outputPath('creation-badge-compass-star-390x664.png')});
  await page.getByTestId('creation-badge-color-target-field').click();
  await page.getByTestId('creation-badge-color-field-royal').click();
  await page.getByTestId('creation-badge-color-target-second').click();
  await page.getByTestId('creation-badge-color-second-amber').click();
  await page.getByTestId('creation-badge-color-target-metal').click();
  await page.getByTestId('creation-badge-color-metal-white').click();
  await page.getByTestId('creation-badge-color-target-field').click();
  await page.getByTestId('creation-badge-color-field-white').click();
  await page.getByTestId('creation-open-emblem-grid').click();
  await page.getByTestId('creation-emblem-category-animals').click();
  const lightEmblemArt=page.getByTestId('creation-emblem-lion-head-art');
  await expect(lightEmblemArt).toHaveCSS('background-color','rgb(28, 47, 94)');
  await page.getByTestId('creation-emblem-category-symbols').click();
  await expect(page.getByTestId('creation-emblem-compass-star')).toHaveCSS('border-width','3px');
  await page.screenshot({path:testInfo.outputPath('creation-emblem-light-metal-390x664.png')});
  await page.getByTestId('creation-emblem-grid-close').click();
  await page.getByTestId('creation-badge-color-target-field').click();
  await page.getByTestId('creation-badge-color-field-royal').click();
  await page.getByTestId('creation-badge-preview').scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('creation-badge-colours-390x664.png')});
  await page.getByTestId('creation-next-2').click();

  await expect(page.getByText('Design your kits')).toBeVisible();
  await expect(page.getByTestId('creation-kit-home-main-royal')).toHaveAttribute('aria-label','royal colour, selected');
  await expect(page.getByTestId('creation-kit-home-second-amber')).toHaveAttribute('aria-label','amber colour, selected');
  await expect(page.getByTestId('creation-kit-home-trim-white')).toHaveAttribute('aria-label','white colour, selected');
  await expect(page.getByTestId('creation-home-shirt-preview-svg-fallback')).toBeVisible({timeout:15000});
  await expect.poll(()=>canvasKitRequested).toBe(true);
  await page.getByTestId('creation-home-shirt-preview').scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('creation-kit-loading-placeholder-390x664.png')});
  releaseCanvasKit();
  await expect(page.getByTestId('realistic-shirt-canvas')).toBeVisible({timeout:15000});
  await expect(page.getByTestId('realistic-shortsocks-canvas')).toBeVisible({timeout:15000});
  await page.screenshot({path:testInfo.outputPath('creation-kit-after-badge-colours-390x664.png')});
  for(const pattern of [
    'centre-stripe','checks','diagonal-stripes','thin-hoops','shoulder-yoke','side-panels','gradient-fade',
  ] as const) {
    const tile=page.getByTestId(`creation-pattern-${pattern}`);
    await tile.scrollIntoViewIfNeeded();
    await tile.click();
    await page.getByTestId('creation-home-shirt-preview').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('realistic-shirt-canvas')).toBeVisible();
    await page.screenshot({path:testInfo.outputPath(`creation-pattern-${pattern}-390x664.png`)});
  }
  await page.getByTestId('creation-kit-home-shorts-black').scrollIntoViewIfNeeded();
  await page.getByTestId('creation-kit-home-shorts-black').click();
  await page.getByTestId('creation-kit-home-main-navy').click();
  await expect(page.getByTestId('creation-kit-home-shorts-black')).toHaveAttribute('aria-label','black colour, selected');
  await expect(page.getByTestId('creation-kit-home-socks-navy')).toHaveAttribute('aria-label','navy colour, selected');
  await page.getByTestId('creation-kit-home-match-shirt').click();
  await expect(page.getByTestId('creation-kit-home-shorts-navy')).toHaveAttribute('aria-label','navy colour, selected');
  await expect(page.getByTestId('creation-kit-home-socks-navy')).toHaveAttribute('aria-label','navy colour, selected');
  await page.getByTestId('creation-kit-home-main-royal').click();
  await expect(page.getByTestId('creation-kit-home-shorts-royal')).toHaveAttribute('aria-label','royal colour, selected');
  await expect(page.getByTestId('creation-kit-home-socks-royal')).toHaveAttribute('aria-label','royal colour, selected');
  for(const pattern of ['stripes','halves','quarters','sash'] as const) {
    await page.getByTestId(`creation-pattern-${pattern}`).scrollIntoViewIfNeeded();
    if(pattern!=='stripes')await page.getByTestId(`creation-pattern-${pattern}`).click();
    await page.getByTestId('creation-home-shirt-preview').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('realistic-shirt-canvas')).toBeVisible();
    await page.screenshot({path:testInfo.outputPath(`creation-sponsor-${pattern}-390x664.png`)});
  }
  await page.screenshot({path:testInfo.outputPath('creation-kit-step-390x664.png')});
  await page.getByTestId('creation-kit-away').click();
  await expect(page.getByTestId('realistic-shirt-canvas')).toBeVisible({timeout:15000});
  await page.getByTestId('creation-away-shirt-preview').scrollIntoViewIfNeeded();
  await page.screenshot({path:testInfo.outputPath('creation-sponsor-white-away-390x664.png')});
  await page.getByTestId('creation-pattern-sash').click();
  await page.screenshot({path:testInfo.outputPath('creation-kits-390x664.png')});
  await page.getByTestId('creation-pattern-sleeves').click();
  await expect(page.getByTestId('realistic-shirt-canvas')).toBeVisible({timeout:15000});
  await page.screenshot({path:testInfo.outputPath('creation-sleeves-390x664.png')});
  await page.getByTestId('creation-pattern-sash').click();
  await page.getByTestId('creation-next-3').click();

  await expect(page.getByTestId('creation-ground-style-screen')).toBeVisible();
  await expect(page.getByText('STEP 4 OF 8 · YOUR GROUND')).toBeVisible();
  await expect(page.getByTestId('creation-ground-preview-stage5')).toBeVisible();
  await expect.poll(()=>page.getByAltText('Traditional ground at stage five')
    .evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({path:testInfo.outputPath('creation-ground-390x664.png')});
  const groundSwipeSurface=page.getByTestId('creation-ground-swipe-surface');
  const swipeBounds=await groundSwipeSurface.boundingBox();
  expect(swipeBounds).not.toBeNull();
  const swipeFromX=swipeBounds!.x+swipeBounds!.width/2;
  const swipeAtY=swipeBounds!.y+swipeBounds!.height/2;
  await page.mouse.move(swipeFromX,swipeAtY);
  await page.mouse.down();
  await page.mouse.move(swipeFromX-80,swipeAtY,{steps:5});
  await page.mouse.up();
  await expect(page.getByTestId('creation-ground-style-title')).toHaveText('Industrial');
  await expect(page.getByAltText('Industrial ground at stage five')).toHaveCSS('object-fit','contain');
  await page.mouse.move(swipeFromX-80,swipeAtY);
  await page.mouse.down();
  await page.mouse.move(swipeFromX,swipeAtY,{steps:5});
  await page.mouse.up();
  await expect(page.getByTestId('creation-ground-style-title')).toHaveText('Traditional');
  await page.mouse.click(swipeFromX,swipeAtY);
  await expect(page.getByTestId('stadium-zoom-viewer')).toBeVisible();
  await page.getByTestId('stadium-zoom-close').click();
  await page.getByTestId('creation-ground-style-dot-5').click();
  await expect(page.getByTestId('creation-ground-style-title')).toHaveText('Parkland');
  await expect.poll(()=>page.getByAltText('Parkland ground at stage five')
    .evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const tallGroundImage=page.getByAltText('Parkland ground at stage five');
  await expect(tallGroundImage).toHaveCSS('object-fit','contain');
  await page.getByTestId('creation-ground-starting-inset').click();
  await expect(page.getByTestId('stadium-zoom-viewer')).toBeVisible();
  await page.getByTestId('stadium-zoom-close').click();
  await page.getByTestId('creation-choose-ground').click();
  await expect(page.getByText('Name your ground')).toBeVisible();
  await page.getByTestId('creation-ground-name-input').fill('Brook Lane');
  await page.screenshot({path:testInfo.outputPath('creation-ground-name-390x664.png')});
  await page.getByTestId('creation-next-5').click();

  await expect(page.getByText('Pick your local rival')).toBeVisible();
  const selectedRival=page.getByTestId('creation-rival-club-2');
  await expect(selectedRival).toBeVisible();
  const rivalName=(await selectedRival.innerText()).split('\n')[0]!;
  const distanceMatch=(await selectedRival.innerText()).match(/(\d+) miles/);
  expect(distanceMatch).not.toBeNull();
  const derbyNote=page.getByText(
    'Not in the same division? The derby happens whenever you end up in the same league.',
  );
  await expect(derbyNote).toBeVisible();
  for(const testId of ['derby-crowd-icon','derby-rivalry-icon','derby-record-icon']) {
    await expect(page.getByTestId(testId)).toBeVisible();
  }
  await derbyNote.scrollIntoViewIfNeeded();
  const recordIcon=page.getByTestId('derby-record-icon');
  await recordIcon.scrollIntoViewIfNeeded();
  const recordBounds=await recordIcon.boundingBox();
  const nextBounds=await page.getByTestId('creation-next-6').boundingBox();
  expect(recordBounds).not.toBeNull();
  expect(nextBounds).not.toBeNull();
  expect(recordBounds!.y+recordBounds!.height).toBeLessThan(nextBounds!.y);
  await page.screenshot({path:testInfo.outputPath('creation-rival-info-390x664.png')});
  await page.getByTestId('creation-next-6').click();

  await expect(page.getByText('You and your squad')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('creation-squad-390x664.png')});
  await page.getByTestId('creation-manager-input').fill('J. Hartley');
  await page.getByTestId('creation-squad-balanced').click();
  await page.getByTestId('creation-next-7').click();

  await expect(page.getByText('Check your club')).toBeVisible();
  await page.getByText('Check your club').evaluate(element=>element.scrollIntoView({block:'start'}));
  await expect(page.getByText('EST. 2026 · DIVISION TWO')).toBeVisible();
  await expect(page.getByTestId('review-rival')).toContainText(`${distanceMatch![1]} miles`);
  for(const testId of [
    'creation-review-home-shirt',
    'creation-review-home-shortsocks',
    'creation-review-away-shirt',
    'creation-review-away-shortsocks',
  ]) {
    const shirt=await page.getByTestId(testId).boundingBox();
    expect(shirt?.width).toBeGreaterThan(30);
    expect(shirt?.height).toBeGreaterThan(60);
  }
  await page.screenshot({path:testInfo.outputPath('creation-final-club-card-390x664.png')});
  await page.getByTestId('review-ground').click();
  await expect(page.getByTestId('creation-ground-style-screen')).toBeVisible();
  await page.getByTestId('creation-choose-ground').click();
  await page.getByTestId('creation-next-5').click();
  await page.getByTestId('creation-next-6').click();
  await page.getByTestId('creation-next-7').click();
  await page.getByTestId('creation-found-club').click();

  await expect(page.getByTestId('nav-club')).toBeVisible();
  await expect(page.getByText('Ashbrook Town',{exact:false}).first()).toBeVisible();
  await page.getByTestId('nav-club').click();
  await expect(page.getByText(rivalName,{exact:false}).first()).toBeVisible();
  await page.getByTestId('nav-match').click();
  for(const testId of [
    'next-match-home-shirt',
    'next-match-away-shirt',
  ]) {
    await expect(page.getByTestId(testId)).toBeVisible({timeout:15000});
  }
  await expect(page.getByTestId('realistic-shirt-canvas').first()).toBeVisible({timeout:15000});
  for(const side of ['home','away']) {
    const badge=await page.getByTestId(`next-match-${side}-badge`).boundingBox();
    const name=await page.getByTestId(`next-match-${side}-name`).boundingBox();
    expect(badge).not.toBeNull();
    expect(name).not.toBeNull();
    expect(Math.abs((badge!.y+badge!.height/2)-(name!.y+name!.height/2))).toBeLessThan(3);
  }
  await page.screenshot({path:testInfo.outputPath('club-next-match-390x664.png')});
  await page.getByTestId('nav-league').click();
  await page.getByTestId('nav-league').evaluate(element=>element.scrollIntoView({block:'nearest',inline:'center'}));
  const ownClubRow=page.locator('[data-testid^="league-club-row-"]').filter({hasText:'Ashbrook Town'});
  await expect(ownClubRow).toBeVisible();
  await expect(ownClubRow.getByRole('img').first()).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('league-table-badge-390x664.png')});
  await page.getByTestId('nav-home').click();
  await expect(page.getByTestId('home-club-name')).toHaveText('Ashbrook Town');
  await expect(page.getByTestId('home-club-badge')).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('home-created-club-badge-390x664.png')});
  await page.getByTestId('nav-squad').click();
  await expect(page.getByText('Your squad',{exact:true})).toBeVisible();
  await expect(page.getByText('Squad Hub',{exact:true})).toHaveCount(0);
  await page.screenshot({path:testInfo.outputPath('squad-created-club-390x664.png')});
  await page.getByTestId('nav-club').click();
  await page.getByTestId('club-edit-identity').click();
  await expect(page.getByText('Design your badge')).toBeVisible();
  await page.getByTestId('creation-badge-shape-shield').click();
  await page.getByTestId('identity-edit-next-kits').click();
  await expect(page.getByText('Design your kits')).toBeVisible();
  await page.getByTestId('creation-pattern-plain').click();
  await page.getByTestId('identity-edit-save').click();
  await expect(page.getByTestId('nav-club')).toBeVisible();
});
