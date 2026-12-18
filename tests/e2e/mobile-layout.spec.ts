import { test, expect, type Page } from '@playwright/test';
import { signin, send } from './helpers';
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
}
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('phone-first home, compact filters and expandable topic overview', async ({
  page,
}, info) => {
  await page.goto('/');
  await fits(page);
  await page.screenshot({ path: info.outputPath('mobile-first-home.png') });
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'All Issues' })
    .click();
  await expect(page.locator('.issue-summary')).toHaveCount(10);
  await expect(page.locator('.overview-disclosure')).toHaveAttribute(
    'data-ready',
    'true',
  );
  const phone = page.viewportSize()!.width < 768;
  await expect(page.locator('.overview-disclosure')).toHaveJSProperty(
    'open',
    !phone,
  );
  if (phone) {
    await page.locator('.overview-disclosure > summary').focus();
    await page.keyboard.press('Enter');
  }
  await expect(
    page.getByRole('list', { name: 'Topic leaderboard' }),
  ).toBeVisible();
  await page.locator('.overview-disclosure > summary').click();
  await fits(page);
  const search = await page.getByLabel('Search issues').boundingBox(),
    sort = await page.getByLabel('Sort by').boundingBox(),
    topic = await page.getByLabel('Topic', { exact: true }).boundingBox();
  if (phone) {
    expect(sort!.y).toBeGreaterThan(search!.y);
    if (page.viewportSize()!.width >= 360)
      expect(Math.abs(sort!.y - topic!.y)).toBeLessThan(3);
    else expect(topic!.y).toBeGreaterThan(sort!.y);
  }
  await page.screenshot({
    path: info.outputPath('mobile-first-issues.png'),
    fullPage: false,
  });
  await page.locator('.overview-disclosure > summary').click();
  await expect(page.locator('.overview-disclosure')).toHaveJSProperty(
    'open',
    true,
  );
  await page
    .locator('.issue-summary')
    .first()
    .getByRole('link', { name: 'View more details' })
    .click();
  await page.locator('.back-link').click();
  await expect(page.locator('.overview-disclosure')).toHaveJSProperty(
    'open',
    true,
  );
});
test('chat, attachment form, issue detail and settings fit a narrow phone', async ({
  page,
}, info) => {
  await signin(page);
  await send(page, 'hello');
  await fits(page);
  await page.screenshot({ path: info.outputPath('mobile-first-chat.png') });
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await fits(page);
  await expect(page.locator('#description')).toBeVisible();
  await fits(page);
  await page.screenshot({ path: info.outputPath('mobile-first-form.png') });
  await page.goto('/issues/eeeeeeee-0000-4000-8000-000000000001');
  await fits(page);
  await page
    .locator('.detail-discussion-section')
    .evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.screenshot({
    path: info.outputPath('mobile-first-discussion.png'),
  });
  const choices = page.locator('.vote-choices');
  expect((await choices.boundingBox())!.width).toBeLessThanOrEqual(
    page.viewportSize()!.width - 32,
  );
  await page.goto('/settings');
  await fits(page);
  await expect(page.getByLabel('First name')).toBeVisible();
});

test('the topic chart opens matching issues without losing search, sort or prototype', async ({
  page,
  request,
}, info) => {
  expect(
    (
      await request.post('http://127.0.0.1:54331/__test/activity', {
        data: { action: 'topics' },
      })
    ).ok(),
  ).toBe(true);
  await page.goto('/issues/p2?q=Fixture&sort=discussed');
  const chart = page.locator('.overview-disclosure');
  await expect(chart).toHaveAttribute('data-ready', 'true');
  if (!(await chart.evaluate((node: HTMLDetailsElement) => node.open)))
    await chart.locator('summary').click();
  const topic = page.getByRole('button', {
    name: /Citation checks: 15 issues/,
  });
  await topic.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Show issues' }).click();
  await expect(page).toHaveURL(/issues\/p2\?.*topic=fixture-citations/);
  await expect(page.getByLabel('Search issues')).toHaveValue('Fixture');
  await expect(page.getByLabel('Sort by')).toHaveValue('discussed');
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue(
    'fixture-citations',
  );
  await expect(page.locator('.issue-summary')).toHaveCount(10);
  await fits(page);
});
test('admin views and account menu fit on phones and dismiss on outside interaction', async ({
  page,
  request,
}, info) => {
  const email = 'moderator@fixtures.invalid';
  await request.post('http://127.0.0.1:54331/__test/admin', {
    data: { email, grant: true },
  });
  await signin(page, email, '/issues');
  await expect(page.getByRole('link', { name: 'Moderation' })).toBeVisible();
  for (const path of [
    '/issues',
    '/moderation',
    '/starters',
    '/settings',
    '/my-issues',
  ]) {
    await page.goto(path);
    const account = page.getByRole('button', { name: 'Account', exact: true });
    await account.click();
    await expect(page.locator('#account-menu')).toBeVisible();
    await fits(page);
    await page.locator('.brand').focus();
    await expect(page.locator('#account-menu')).toHaveCount(0);
    await page.screenshot({
      path: info.outputPath(path.slice(1) + '-admin.png'),
    });
  }
});
