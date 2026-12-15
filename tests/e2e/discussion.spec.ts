import { test, expect, type Page } from '@playwright/test';
import { signin } from './helpers';
const id = 'eeeeeeee-0000-4000-8000-000000000001';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
async function all(page: Page) {
  const show = page.getByRole('button', { name: /^Show all comments/ });
  if (await show.count()) {
    await show.click();
    await expect(page.locator('.expanded-comments-actions')).toBeVisible();
  }
  while (
    await page
      .getByRole('button', { name: 'Load more comments', exact: true })
      .count()
  ) {
    const count = await page.locator('.comment-thread').count();
    await page
      .getByRole('button', { name: 'Load more comments', exact: true })
      .click();
    await expect
      .poll(() => page.locator('.comment-thread').count())
      .toBeGreaterThan(count);
  }
}
test('compact cards open public chronological discussions with bounded reply pages', async ({
  page,
  request,
}, info) => {
  await page.goto('/issues');
  await expect(page.locator('.case-discussion')).toHaveCount(0);
  await page
    .locator('.issue-summary')
    .first()
    .getByRole('link', { name: 'View issue' })
    .click();
  await expect(page).toHaveURL('/issues/' + id);
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await expect(page.locator('.vote-bar')).toHaveCount(0);
  const result = await (
    await request.get('/api/issues/' + id + '/discussion?view=comments')
  ).json();
  expect(result.items).toHaveLength(10);
  expect(result.has_more).toBe(true);
  expect(result.items[0].created_at <= result.items[1].created_at).toBe(true);
  await all(page);
  await expect(page.locator('.comment-thread')).toHaveCount(14);
  const thread = page.locator('.comment-thread').first();
  await thread.getByRole('button', { name: 'Show 12 replies' }).click();
  await expect(
    thread.locator('.comment-replies .discussion-comment'),
  ).toHaveCount(10);
  await thread.getByRole('button', { name: 'Show more replies' }).click();
  await expect(
    thread.locator('.comment-replies .discussion-comment'),
  ).toHaveCount(12);
  const body = await (await request.get('/api/issues')).text();
  expect(body).not.toMatch(/user_id|owner_id|@fixtures.invalid|11111111-1111/);
  await page
    .locator('.detail-discussion-section')
    .screenshot({ path: info.outputPath('discussion-pages.png') });
});
test('votes persist while comments remain visible before and after withdrawing a ballot', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  const up = page.getByRole('button', { name: 'Wanted behavior', exact: true }),
    down = page.getByRole('button', { name: 'Unwanted behavior', exact: true });
  await expect(up).toHaveAttribute('aria-pressed', 'true');
  await up.click();
  await expect(page.locator('.vote-bar')).toHaveCount(0);
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await down.click();
  await expect(down).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(down).toHaveAttribute('aria-pressed', 'true');
});
test('comment retry preserves text and idempotency, safe content and independent labels; replies survive author deletion', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  const text = 'Useful example <img src=x onerror="window.injected=true">';
  await page
    .getByLabel('Comment label', { exact: false })
    .selectOption('mixed');
  await page.getByLabel('Add a comment', { exact: true }).fill(text);
  let fail = true;
  const ids: string[] = [];
  await page.route('**/api/issues/*/discussion', async (route) => {
    if (
      route.request().method() === 'POST' &&
      route.request().postDataJSON().action === 'comment'
    ) {
      ids.push(route.request().postDataJSON().id);
      if (fail) {
        fail = false;
        return route.fulfill({
          status: 503,
          json: { message: 'Connection interrupted. Retry.' },
        });
      }
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Connection interrupted');
  await expect(page.getByLabel('Add a comment', { exact: true })).toHaveValue(
    text,
  );
  await page.getByRole('button', { name: 'Comment', exact: true }).click();
  expect(ids[0]).toBe(ids[1]);
  const root = page
    .locator('.comment-thread')
    .filter({ has: page.getByText(text, { exact: true }) });
  await expect(root).toBeVisible();
  await expect(root).toContainText('Mixed / depends');
  await expect(root.locator('.comment-body img')).toHaveCount(0);
  await root.getByRole('button', { name: 'Reply', exact: true }).click();
  await root
    .getByLabel('Reply to Name not set')
    .fill('My reasoning in this context.');
  await root.getByRole('button', { name: 'Post reply' }).click();
  await expect(root.locator('.comment-replies')).toContainText(
    'My reasoning in this context.',
  );
  await root
    .locator('.discussion-comment')
    .first()
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Delete your comment?' })
    .getByRole('button', { name: 'Delete comment', exact: true })
    .click();
  await all(page);
  await expect(
    page.getByText('This comment was deleted.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await all(page);
  await expect(
    page.getByText('This comment was deleted.', { exact: true }),
  ).toBeVisible();
});
test('comment loading can retry and a new reply does not skip unloaded older replies', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  let fail = true;
  await page.route('**/discussion?view=comments**', async (route) => {
    if (fail) {
      fail = false;
      return route.fulfill({
        status: 503,
        json: { message: 'Comments temporarily unavailable.' },
      });
    }
    await route.continue();
  });
  await page.getByRole('button', { name: /^Show all comments/ }).click();
  await expect(page.getByRole('alert')).toContainText(
    'temporarily unavailable',
  );
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Retry comments', exact: true })
    .click();
  await expect(page.locator('.comment-thread')).toHaveCount(10);
  const root = page.locator('.comment-thread').first();
  await root.getByRole('button', { name: 'Reply', exact: true }).click();
  await root
    .getByLabel('Reply to Name not set')
    .fill('Newest reply in the long thread.');
  await root.getByRole('button', { name: 'Post reply' }).click();
  await expect(
    root.locator('.comment-replies .discussion-comment'),
  ).toHaveCount(11);
  await root.getByRole('button', { name: 'Show more replies' }).click();
  await expect(
    root.locator('.comment-replies .discussion-comment'),
  ).toHaveCount(13);
});
