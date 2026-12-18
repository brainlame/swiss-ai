import { test, expect } from '@playwright/test';
import {
  layoutFor,
  prototypePath,
  type IssuePrototype,
} from '../../src/lib/issue-prototypes.ts';
import { signin } from './helpers';
const id = 'eeeeeeee-0000-4000-8000-000000000001';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('all eight overview routes share search and selector context with distinct presentations', async ({
  page,
}) => {
  for (let v = 1; v <= 8; v++) {
    await page.goto(v === 1 ? '/issues' : '/issues/p' + v);
    await expect(page.locator('.issue-summary')).toHaveCount(10);
    await expect(page.getByLabel('All Issues prototype')).toHaveValue(
      String(v),
    );
    const layout = layoutFor(v as IssuePrototype);
    const card = page.locator('.issue-summary').first();
    if ([6, 8].includes(layout))
      await expect(card).not.toContainText(
        'Add a commitment to explain uncertainty and verification.',
      );
    else
      await expect(card.locator('h2').first()).toHaveText(
        layout === 7
          ? 'An AI response to discuss'
          : layout === 5
            ? 'The chatbot admitted uncertainty and explained how to verify its answer.'
            : 'Add a commitment to explain uncertainty and verification.',
      );
    if ([1, 4, 5].includes(layout))
      await expect(card.locator('.case-discussion')).toHaveCount(0);
    if (layout === 2) {
      await expect(card.locator('.upvote-count')).toContainText(
        '1 wanted behavior',
      );
      await expect(card.locator('.comment-thread')).toHaveCount(5);
    }
    if (layout === 3) {
      await expect(card.locator('.vote-summary,.comment-composer')).toHaveCount(
        0,
      );
      await expect(
        card.getByRole('button', { name: 'Wanted behavior', exact: true }),
      ).toBeVisible();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.getByLabel('Search issues').fill('uncertainty');
  await expect(page.locator('.issue-summary')).toHaveCount(1);
  await page.getByLabel('Sort by').selectOption('discussed');
  await page.getByLabel('All Issues prototype').selectOption('6');
  await expect(page.getByLabel('Search issues')).toHaveValue('uncertainty');
  await expect(page.getByLabel('Sort by')).toHaveValue('discussed');
  await expect(page.locator('.issue-summary')).toHaveCount(1);
});
test('P6 public counts and five-comment pages stay independent and controls never navigate', async ({
  page,
}) => {
  await page.goto('/issues/p6');
  const card = page.locator('.issue-summary').first();
  await expect(card.locator('.discussion-heading')).toContainText('26');
  await expect(card.locator('.comment-thread')).toHaveCount(5);
  await card.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(card.locator('.comment-thread')).toHaveCount(10);
  await card.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(card.locator('.comment-thread')).toHaveCount(14);
  await expect(
    card.getByRole('button', { name: 'Load more', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.locator('.issue-summary').nth(1).locator('.comment-thread'),
  ).toHaveCount(0);
  await expect(page).toHaveURL('/issues/p6');
  const normal = await (
    await page.request.get('/api/issues/' + id + '/discussion')
  ).json();
  expect(normal.can_view_results).toBe(false);
  expect(normal.upvotes).toBe(0);
});
test('P3 explanation requires a successful vote and shares normal comments without reopening on refresh', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/p3');
  const card = page.locator('.issue-summary').first();
  await expect(card.locator('.comment-composer')).toHaveCount(0);
  await card
    .getByRole('button', { name: 'Unwanted behavior', exact: true })
    .click();
  await expect(card.locator('.comment-guidance')).toHaveText(
    'Why did you choose this? What would you prefer the AI to do?',
  );
  const draft = card.getByLabel('Add a comment', { exact: true });
  await draft.fill('A shared prototype explanation.');
  let fail = true;
  await page.route('**/api/issues/*/discussion', async (route) => {
    if (
      fail &&
      route.request().method() === 'POST' &&
      route.request().postDataJSON().action === 'comment'
    ) {
      fail = false;
      return route.fulfill({
        status: 503,
        json: { message: 'Synthetic failure. Retry.' },
      });
    }
    await route.continue();
  });
  await card.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(draft).toHaveValue('A shared prototype explanation.');
  await expect(card.getByRole('alert')).toContainText('Synthetic failure');
  await card.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(card.locator('.comment-composer')).toHaveCount(0);
  await expect(card).toContainText('Explanation posted.');
  await page.reload();
  await expect(card.locator('.comment-composer')).toHaveCount(0);
  await expect(card.locator('.comment-list')).toContainText(
    'A shared prototype explanation.',
  );
  await expect(card.locator('.comment-list')).not.toContainText(
    'The proposed improvement should explain when verification',
  );
  await page.getByLabel('All Issues prototype').selectOption('6');
  await expect(
    card.getByRole('button', { name: 'Unwanted behavior', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(card.locator('.discussion-heading')).toContainText('27');
  for (let i = 0; i < 2; i++)
    await card.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(card.locator('.comment-list')).toContainText(
    'A shared prototype explanation.',
  );
});
test('P8 private preferences replace, persist and clear with keyboard and outside dismissal', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/p8');
  const card = page.locator('.issue-summary').first();
  const menu = card.locator('.interest-menu');
  const trigger = menu.locator('summary');
  const href = await card
    .getByRole('link', { name: 'View more details', exact: true })
    .getAttribute('href');
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await expect(menu).toHaveJSProperty('open', true);
  await page.keyboard.press('Escape');
  await expect(menu).toHaveJSProperty('open', false);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole('button', { name: /^Interested/ }).click();
  await expect(menu).toHaveJSProperty('open', false);
  await page.reload();
  await trigger.click();
  await expect(
    menu.getByRole('button', { name: /^Interested/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: /^Not interested/ }).click();
  await expect(menu).toHaveJSProperty('open', false);
  await trigger.click();
  await expect(
    menu.getByRole('button', { name: /^Not interested/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await menu.getByRole('button', { name: 'Clear preference' }).click();
  await expect(menu).toHaveJSProperty('open', false);
  await trigger.click();
  await expect(
    menu.getByRole('button', { name: 'Clear preference' }),
  ).toHaveCount(0);
  await page.getByRole('heading', { name: 'All Issues', exact: true }).click();
  await expect(menu).toHaveJSProperty('open', false);
  expect(
    await card
      .getByRole('link', { name: 'View more details', exact: true })
      .getAttribute('href'),
  ).toBe(href);
});
test('detail return and browser Back restore each prototype and appended pages', async ({
  page,
}) => {
  for (const v of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    await page.goto(prototypePath(v) + '?sort=discussed');
    await page
      .locator('.load-more')
      .getByRole('button', { name: 'Load more', exact: true })
      .click();
    await expect(page.locator('.issue-summary')).toHaveCount(20);
    const link = page
      .locator('.issue-summary')
      .nth(12)
      .getByRole('link', { name: 'View more details', exact: true });
    await link.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    await link.click();
    await expect(
      page.getByRole('heading', { name: 'Issue details', exact: true }),
    ).toBeVisible();
    if (v % 2) await page.goBack();
    else await page.locator('.back-link').click();
    await expect(page).toHaveURL(prototypePath(v) + '?sort=discussed');
    await expect(page.locator('.issue-summary')).toHaveCount(20);
    await expect
      .poll(async () => Math.abs((await page.evaluate(() => scrollY)) - y))
      .toBeLessThan(100);
  }
  await page.goto('/issues/' + id + '?returnTo=https://evil.test');
  await expect(page.locator('.back-link')).toHaveAttribute('href', '/issues');
});
test('signed-out interest selection returns through the normal authentication flow', async ({
  page,
}) => {
  await page.goto('/issues/p8?q=uncertainty');
  const menu = page.locator('.interest-menu').first();
  await menu.locator('summary').click();
  await menu.getByRole('button', { name: /^Interested/ }).click();
  await expect(page).toHaveURL(/\/signin\?next=%2Fissues%2Fp8/);
});

test('return after a shared vote reloads the loaded window without stale cached content', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/p3?sort=discussed');
  await page
    .locator('.load-more')
    .getByRole('button', { name: 'Load more', exact: true })
    .click();
  await expect(page.locator('.issue-summary')).toHaveCount(20);
  const link = page
    .locator('.issue-summary')
    .nth(12)
    .getByRole('link', { name: 'View more details', exact: true });
  await link.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await link.click();
  await expect(
    page.getByRole('heading', { name: 'Issue details', exact: true }),
  ).toBeVisible();
  const vote = page.getByRole('button', {
    name: 'Unwanted behavior',
    exact: true,
  });
  await vote.click();
  await expect(vote).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.back-link').click();
  await expect(page).toHaveURL('/issues/p3?sort=discussed');
  await expect(page.locator('.issue-summary')).toHaveCount(20);
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => scrollY)) - y))
    .toBeLessThan(100);
});
