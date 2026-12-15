import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { signin, send } from './helpers';
const tour = (page: Page) => page.locator('.tutorial-bubble');
const next = (page: Page) =>
  tour(page).getByRole('button', { name: 'Next', exact: true });
test.beforeEach(async ({ request }) => {
  await request.post('http://127.0.0.1:54331/__test/reset');
});
async function reachChat(page: Page) {
  await expect(tour(page)).toContainText('Step 1 of 6');
  await tour(page).getByRole('button', { name: 'Start tour' }).click();
  await expect(tour(page)).toContainText('Step 2 of 6');
  await page
    .locator('.starter-item')
    .first()
    .getByRole('link', { name: 'View issue' })
    .click();
  await expect(
    page.locator('[data-tour="evidence"] .evidence-heading'),
  ).toHaveClass(/tutorial-target/);
  await next(page).click();
  await expect(tour(page)).toContainText('Step 3 of 6');
  await next(page).click();
  await expect(tour(page)).toContainText('Explain your view');
  await next(page).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'All Issues' })
    .click();
  await expect(page.locator('.filter-bar')).toHaveClass(/tutorial-target/);
  await next(page).click();
  await next(page).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'Chatbot' })
    .click();
  await expect(tour(page)).toContainText('Start a conversation');
}
test('new participant explores a starter, skips judgment, selects evidence and submits a real issue', async ({
  page,
  request,
}, info) => {
  await request.post('http://127.0.0.1:54331/__test/starters', { data: {} });
  await signin(page, 'tour-' + randomUUID() + '@fixtures.invalid', '/');
  await reachChat(page);
  await expect(tour(page).getByRole('progressbar')).toHaveAttribute(
    'max',
    '19',
  );
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 500) {
    await page.getByLabel('Message', { exact: true }).click();
    await page.setViewportSize({ width: viewport.width, height: 350 });
  }
  await send(page, 'hello');
  if (viewport) await page.setViewportSize(viewport);
  await send(page, 'second greeting');
  await page
    .getByRole('button', { name: 'Submit an issue', exact: true })
    .click();
  await expect(page.locator('.selection-controls')).toHaveClass(
    /tutorial-target/,
  );
  await page.getByLabel('First exchange').selectOption('0');
  await page.getByLabel('Last exchange').selectOption('0');
  await next(page).click();
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page.locator('.evidence-bubble')).toHaveCount(2);
  await next(page).click();
  await page
    .locator('#description')
    .fill('A greeting received a helpful response.');
  await next(page).click();
  await page.locator('#improvement').fill('Keep simple greetings welcoming.');
  await next(page).click();
  await page.screenshot({ path: info.outputPath('tutorial-form.png') });
  await page.locator('#description').fill('');
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page).toHaveURL(/\/submit/);
  await expect(tour(page)).toContainText('Submit a real issue');
  await page
    .locator('#description')
    .fill('A greeting received a helpful response.');
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/[a-f0-9-]+$/);
  await expect(tour(page)).toContainText('Your example is shared');
  await next(page).click();
  await expect(page).toHaveURL('/');
  await expect(tour(page)).toContainText('Step 6 of 6');
  await expect
    .poll(async () => {
      const a = await tour(page).boundingBox(),
        b = await page.locator('#principles-heading').boundingBox();
      return !!a && !!b && a.y + a.height < b.y;
    })
    .toBe(true);
  await page.screenshot({ path: info.outputPath('tutorial-reference.png') });
  await tour(page).getByRole('button', { name: 'Finish', exact: true }).click();
  await expect(tour(page)).toHaveCount(0);
});
test('missing starters are graceful, skipping creates nothing, returning users stay dismissed and replay works', async ({
  page,
}, info) => {
  const email = 'tour-' + randomUUID() + '@fixtures.invalid';
  await signin(page, email, '/');
  await tour(page).getByRole('button', { name: 'Start tour' }).click();
  await expect(tour(page)).toContainText('Starter examples are being curated');
  await tour(page).getByRole('button', { name: 'Skip example' }).click();
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'All Issues' })
    .click();
  await next(page).click();
  await next(page).click();
  await tour(page).getByRole('button', { name: 'Skip creating' }).click();
  await expect(tour(page)).toContainText('Step 6 of 6');
  await tour(page).getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
  await signin(page, email, '/');
  await expect(tour(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Replay tutorial' }).click();
  await expect(tour(page)).toContainText('Step 1 of 6');
  await tour(page).getByRole('button', { name: 'Skip tour' }).click();
  await expect(tour(page)).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('home-empty-starters.png') });
  expect(
    (await (await page.request.get('/api/issues/overview')).json()).total,
  ).toBe(26);
});
