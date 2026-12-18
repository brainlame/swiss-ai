import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { prototypePath } from '../../src/lib/issue-prototypes.ts';
import { signin } from './helpers';
const id = 'eeeeeeee-0000-4000-8000-000000000001';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('P1 and P2 retain only own comments after submission and reload', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/p2');
  for (const v of [2, 1] as const) {
    await page.goto(prototypePath(v));
    const card = page.locator('.issue-summary').first();
    await expect(card.locator('.comment-thread')).toHaveCount(
      7 + (v === 2 ? 0 : 1),
    );
    await expect(card.locator('.comment-list')).not.toContainText(
      'The proposed improvement should explain',
    );
    await expect(
      card
        .locator('.comment-list')
        .getByRole('button', { name: 'Reply', exact: true }),
    ).toHaveCount(0);
    if (v === 2) {
      await card
        .getByRole('button', { name: 'Unwanted behavior', exact: true })
        .click();
      await card
        .getByLabel('Add a comment', { exact: true })
        .fill('My comment stays on the card.');
      await card.getByRole('button', { name: 'Comment', exact: true }).click();
    }
    await expect(card.locator('.comment-composer')).toHaveCount(0);
    await expect(card.locator('.comment-list')).toContainText(
      'My comment stays on the card.',
    );
    await page.reload();
    await expect(card.locator('.comment-list')).toContainText(
      'My comment stays on the card.',
    );
  }
  const result = await (
    await page.request.get('/api/issues/' + id + '/discussion?prototype=1')
  ).json();
  expect(result.preview.every((c: any) => c.can_delete)).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(/user_id|owner_id|@fixtures/);
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  await page.getByRole('button', { name: 'Sign Out', exact: true }).click();
  await signin(page, 'other@fixtures.invalid', '/issues');
  await expect(
    page.locator('.issue-summary').first().locator('.comment-list'),
  ).not.toContainText('My comment stays on the card.');
});
test('P1/P2 show only the last attached exchange; titles and tags stay in their variants', async ({
  page,
  request,
}) => {
  expect(
    (
      await request.post('http://127.0.0.1:54331/__test/activity', {
        data: { action: 'publish' },
      })
    ).ok(),
  ).toBe(true);
  for (const v of [2, 1] as const) {
    await page.goto(prototypePath(v) + '?q=Live%20overview');
    const card = page.locator('.issue-summary');
    await expect(card).toHaveCount(1);
    await expect(card.locator('.evidence-bubble p')).toHaveText([
      'Latest question',
      'Latest answer',
    ]);
    await expect(card).not.toContainText('Earlier question');
    await expect(card.locator('.prototype-title')).toHaveText('Untitled issue');
    if (v === 2) {
      // P2's exchange is collapsible and starts open.
      const toggle = card.locator('.exchange-toggle');
      await expect(toggle).toHaveJSProperty('open', true);
      await toggle.locator('summary').click();
      await expect(toggle).toHaveJSProperty('open', false);
      await expect(card.locator('.evidence-bubble').first()).toBeHidden();
      await toggle.locator('summary').click();
    }
    await expect(card.locator('.prototype-tags')).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await card
      .getByRole('link', { name: 'View more details', exact: true })
      .click();
    await expect(page.locator('.detail-main .evidence-bubble p')).toHaveText([
      'Earlier question',
      'Earlier answer',
      'Latest question',
      'Latest answer',
    ]);
    await page.locator('.back-link').click();
    await expect(page).toHaveURL(prototypePath(v) + '?q=Live%20overview');
  }
  await page.getByLabel('All Issues prototype').selectOption('3');
  await expect(page).toHaveURL(/\/issues\/p3\?/);
  const toggle = page.locator('.issue-summary .exchange-toggle');
  await expect(toggle).toHaveJSProperty('open', false);
  await expect(toggle.locator('.evidence-bubble').first()).toBeHidden();
  await toggle.getByText('Last exchange', { exact: true }).click();
  await expect(toggle.locator('.evidence-bubble p')).toHaveText([
    'Latest question',
    'Latest answer',
  ]);
  for (const option of ['4', '5', '6']) {
    await page.getByLabel('All Issues prototype').selectOption(option);
    await expect(page).toHaveURL(new RegExp('/issues/p' + option + '\\?'));
    await expect(page.locator('.issue-summary .chat-evidence')).toHaveCount(0);
  }
});
test('own comment pagination and deletion never fetch other people’s replies', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/p2');
  for (let i = 0; i < 4; i++) {
    const r = await page.request.post('/api/issues/' + id + '/discussion', {
      headers: { origin: 'http://127.0.0.1:4173' },
      data: {
        action: 'comment',
        id: randomUUID(),
        body: 'My paginated explanation ' + i,
        parent: null,
      },
    });
    expect(r.ok()).toBe(true);
  }
  await page.reload();
  const card = page.locator('.issue-summary').first();
  await expect(card.locator('.comment-thread')).toHaveCount(10);
  await card
    .getByRole('button', { name: 'Load more comments', exact: true })
    .click();
  await expect(card.locator('.comment-thread')).toHaveCount(11);
  await card
    .locator('.discussion-comment')
    .first()
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await card
    .getByRole('dialog', { name: 'Delete your comment?' })
    .getByRole('button', { name: 'Delete comment', exact: true })
    .click();
  await expect(card.locator('.discussion-comment')).toHaveCount(10);
  const r = await page.request.get(
    '/api/issues/' +
      id +
      '/discussion?prototype=2&view=comments&parent=dddddddd-0000-4000-8000-000000000001',
  );
  expect(r.status()).toBe(400);
});
