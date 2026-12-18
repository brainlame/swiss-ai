import { test, expect } from '@playwright/test';
import { signin } from './helpers';
const id = 'eeeeeeee-0000-4000-8000-000000000001';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('compact summaries preserve search, sorting, loaded pages and scroll through detail navigation', async ({
  page,
}, info) => {
  await page.goto('/issues?q=Fixture&sort=discussed');
  await expect(page.locator('.issue-summary')).toHaveCount(10);
  await expect(page.locator('.case-discussion')).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(page.locator('.issue-summary')).toHaveCount(20);
  const target = page
    .locator('.issue-summary')
    .nth(13)
    .getByRole('link', { name: 'View issue', exact: true });
  await target.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  await target.click();
  await expect(page).toHaveURL(/\/issues\/[a-f0-9-]+\?returnTo=/);
  await expect(
    page.getByRole('heading', { name: 'What happened', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('link', { name: 'All Issues', exact: true })
    .first()
    .click();
  await expect(page).toHaveURL('/issues?q=Fixture&sort=discussed');
  await expect(page.locator('.issue-summary')).toHaveCount(20);
  await expect(page.getByRole('searchbox')).toHaveValue('Fixture');
  await expect(page.getByLabel('Sort by')).toHaveValue('discussed');
  await expect
    .poll(() => page.evaluate(() => scrollY))
    .toBeGreaterThan(before - 180);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath('compact-overview.png') });
});
test('curates existing starter examples with independent summaries and records the visible collection', async ({
  page,
  request,
}, info) => {
  await request.post('http://127.0.0.1:54331/__test/starters', { data: {} });
  await signin(page, 'moderator@fixtures.invalid', '/starters');
  await page
    .getByLabel('Issue URL or ID')
    .fill('/issues/eeeeeeee-0000-4000-8000-000000000002');
  await page.getByRole('button', { name: 'Add issue', exact: true }).click();
  await expect(page.locator('.moderation-row')).toHaveCount(2);
  await page
    .locator('.moderation-row')
    .nth(1)
    .getByLabel('Editorial summary', { exact: false })
    .fill('A different everyday situation to consider.');
  await page
    .getByRole('button', { name: 'Move example 2 up', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Save collection', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Collection saved');
  await page.goto('/');
  await expect(page.locator('.starter-item')).toHaveCount(2);
  await expect(page.locator('.starter-item').first()).toContainText(
    'A different everyday situation',
  );
  await expect(
    page.getByText(
      'Draw on your own experiences, identities, and everyday life.',
      { exact: false },
    ),
  ).toBeVisible();
  await page
    .locator('.starter-section')
    .screenshot({ path: info.outputPath('starter-collection.png') });
  const controls = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(controls.getByRole('link', { name: 'Settings' })).toHaveCount(0);
});
test('admin hide and restore preserve the issue and comments, with private reasons', async ({
  page,
  request,
}, info) => {
  await request.post('http://127.0.0.1:54331/__test/admin', {
    data: { email: 'moderator@fixtures.invalid', grant: true },
  });
  await signin(page, 'moderator@fixtures.invalid', '/issues/' + id);
  await page.getByRole('button', { name: 'Hide issue', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Hide issue?', exact: true });
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.detail-main')).toBeVisible();
  await page.getByRole('button', { name: 'Hide issue', exact: true }).click();
  await dialog
    .getByLabel('Internal reason')
    .fill('Synthetic moderation verification');
  await dialog.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(
    page.getByText('Hidden · Admin preview', { exact: true }),
  ).toBeVisible();
  await page.goto('/moderation');
  await expect(page.locator('.moderation-row').first()).toContainText(
    'Synthetic moderation verification',
  );
  await page.screenshot({ path: info.outputPath('moderation.png') });
  await page
    .locator('.moderation-row')
    .first()
    .getByRole('button', { name: 'Restore issue', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Restore issue?', exact: true })
    .getByRole('button', { name: 'Restore', exact: true })
    .click();
  await expect(page.locator('.moderation-row')).toHaveCount(0);
  await page.goto('/issues/' + id);
  await expect(page.locator('.case-discussion')).toBeVisible();
  const first = page.locator('.comment-thread').first();
  await first
    .getByRole('button', { name: 'Hide comment', exact: true })
    .click();
  const cd = page.getByRole('dialog', { name: 'Hide comment?', exact: true });
  await cd.getByLabel('Internal reason').fill('Synthetic comment reason');
  await cd.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(first).toContainText('Comment hidden by moderation');
  const data = await (
    await page.request.get('/api/issues/' + id + '/discussion?view=comments')
  ).text();
  expect(data).not.toContain('Synthetic comment reason');
});
test('comments are immediately public with persistent guidance and vote-linked alignment', async ({
  page,
}, info) => {
  await page.goto('/issues/' + id);
  // Signed-out readers see the "vote first" panel and can open the discussion.
  await expect(page.locator('.discussion-gate')).toBeVisible();
  await expect(page.locator('.comment-thread')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Show the discussion', exact: true })
    .click();
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await expect(page.locator('.vote-bar')).toHaveCount(0);
  expect(
    (
      await page.request.get('/api/issues/' + id + '/discussion?view=comments')
    ).status(),
  ).toBe(200);
  await signin(page, 'moderator@fixtures.invalid', '/issues/' + id);
  const draft = page.getByLabel('Add a comment', { exact: true });
  await expect(page.getByLabel('Comment label', { exact: false })).toHaveCount(
    0,
  );
  await draft.fill('This depends on who is asking and the context.');
  await expect(
    page.getByText('Why did you judge this response this way?', {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  const comment = page
    .locator('.discussion-comment')
    .filter({ hasText: 'This depends on who is asking and the context.' });
  await expect(comment).toBeVisible();
  await expect(comment.locator('.vote-neutral')).toHaveText('No vote');
  await page
    .getByRole('button', { name: 'Wanted behavior', exact: true })
    .click();
  await expect(
    comment.getByRole('button', { name: /^Voted wanted behavior\./ }),
  ).toBeVisible();
  await page
    .locator('.detail-discussion-section')
    .screenshot({ path: info.outputPath('unified-discussion.png') });
});

test('My Issues return navigation discards cached content after external moderation', async ({
  page,
  request,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/my-issues');
  await expect(page.locator('.issue-summary')).toHaveCount(12);
  await page
    .locator('.issue-summary')
    .first()
    .getByRole('link', { name: 'View more details', exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp('/issues/' + id + '\\?returnTo='));
  expect(
    (await page.request.get('/api/issues/' + id + '/evidence/0')).status(),
  ).toBe(200);
  await request.post('http://127.0.0.1:54331/__test/activity', {
    data: { action: 'hide', id },
  });
  await page.locator('.back-link').click();
  await expect(page).toHaveURL('/my-issues');
  await expect(
    page.locator(`.issue-summary a[href="/issues/${id}"]`),
  ).toHaveCount(0);
  expect(
    (await page.request.get('/api/issues/' + id + '/evidence/0')).status(),
  ).toBe(404);
});
