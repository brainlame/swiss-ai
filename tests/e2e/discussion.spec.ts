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
  await page.goto('/issues/p5');
  await expect(page.locator('.case-discussion')).toHaveCount(0);
  await page
    .locator('.issue-summary')
    .first()
    .getByRole('link', { name: 'View more details' })
    .click();
  await expect(page).toHaveURL(new RegExp('/issues/' + id + '\\?returnTo='));
  await page
    .getByRole('button', { name: 'Show the discussion', exact: true })
    .click();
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
test('comment retry preserves text and idempotency and safe content; replies survive author deletion', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  const text = 'Useful example <img src=x onerror="window.injected=true">';
  await expect(page.getByLabel('Comment label', { exact: false })).toHaveCount(
    0,
  );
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
  await expect(
    root.getByRole('button', { name: /^Voted wanted behavior\./ }),
  ).toHaveCount(1);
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

test('every own comment and reply follows the current vote without closing expanded threads', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  await all(page);
  const root = page.locator('.comment-thread').first();
  await root.getByRole('button', { name: 'Reply', exact: true }).click();
  await root
    .getByLabel('Reply to Name not set')
    .fill('My reply follows my ballot.');
  await expect(root.getByLabel('Reply label', { exact: false })).toHaveCount(0);
  await root.getByRole('button', { name: 'Post reply' }).click();
  const reply = root
    .locator('.discussion-comment')
    .filter({ hasText: 'My reply follows my ballot.' });
  await expect(
    reply.getByRole('button', { name: /^Voted wanted behavior\./ }),
  ).toBeVisible();
  const ownRoot = root.locator('.discussion-comment').first();
  await page
    .getByRole('button', { name: 'Unwanted behavior', exact: true })
    .click();
  await expect(
    ownRoot.getByRole('button', { name: /^Voted unwanted behavior\./ }),
  ).toBeVisible();
  await expect(
    reply.getByRole('button', { name: /^Voted unwanted behavior\./ }),
  ).toBeVisible();
  await expect(page.locator('.comment-thread')).toHaveCount(14);
  await reply.getByRole('button', { name: "About this user's vote" }).click();
  await expect(reply.getByRole('status')).toHaveText(
    'This user voted unwanted behavior.',
  );
  await reply
    .getByRole('button', { name: "About this user's vote" })
    .press('Escape');
  await expect(reply.getByRole('status')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Unwanted behavior', exact: true })
    .click();
  await expect(reply.locator('.vote-neutral')).toHaveText('No vote');
  await expect(ownRoot.locator('.vote-neutral')).toHaveText('No vote');
  await expect(page.locator('.vote-bar')).toHaveCount(0);
});

test('title-only previews (P5) show the title once and a centered View issue action', async ({
  page,
}) => {
  await page.goto('/issues/p5');
  const card = page.locator('.issue-summary').first();
  await expect(card.locator('h2')).toHaveText('Untitled issue');
  await expect(card).not.toContainText('The chatbot admitted uncertainty');
  await expect(card).not.toContainText('Add a commitment to explain');
  await expect(card).not.toContainText(
    /Sample issue|Article \d|\d+ votes|\d+ comments/,
  );
  await expect(
    card.locator('.vote-summary, .upvote-count, .downvote-count'),
  ).toHaveCount(0);
  const button = await card
    .getByRole('link', { name: 'View more details', exact: true })
    .boundingBox();
  const box = await card.boundingBox();
  expect(
    Math.abs(button!.x + button!.width / 2 - box!.x - box!.width / 2),
  ).toBeLessThan(2);
});

test('a saved ballot updates comment thumbs even when the totals refresh fails', async ({
  page,
}) => {
  await signin(page, 'citizen@fixtures.invalid', '/issues/' + id);
  const draft = page.getByLabel('Add a comment', { exact: true });
  await draft.fill('Keep my unfinished explanation.');
  const root = page
    .locator('.comment-thread')
    .first()
    .locator('.discussion-comment')
    .first();
  await page.route('**/api/issues/*/discussion', async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({
        status: 503,
        json: { message: 'Temporary read failure.' },
      });
    await route.continue();
  });
  const down = page.getByRole('button', {
    name: 'Unwanted behavior',
    exact: true,
  });
  await down.click();
  await expect(page.getByRole('alert')).toContainText('Your vote was saved');
  await expect(down).toHaveAttribute('aria-pressed', 'true');
  await expect(
    root.getByRole('button', { name: /^Voted unwanted behavior\./ }),
  ).toBeVisible();
  await expect(draft).toHaveValue('Keep my unfinished explanation.');
  await down.click();
  await expect(root.locator('.vote-neutral')).toHaveText('No vote');
  await expect(page.locator('.vote-bar')).toHaveCount(0);
  await page.unroute('**/api/issues/*/discussion');
  await page
    .getByRole('button', { name: 'Retry discussion', exact: true })
    .click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(draft).toHaveValue('Keep my unfinished explanation.');
});

test('issue page keeps others’ reasoning behind a vote unless the reader opens it', async ({
  page,
}) => {
  await signin(page, 'other@fixtures.invalid', '/issues/' + id);
  await expect(page.locator('.issue-header h1')).not.toHaveText(
    'Issue details',
  );
  const gate = page.locator('.discussion-gate');
  await expect(gate).toContainText('Vote to see how others judged this issue');
  await expect(page.locator('.comment-thread')).toHaveCount(0);
  await expect(page.getByLabel('Add a comment', { exact: true })).toHaveCount(
    0,
  );
  const up = page.getByRole('button', { name: 'Wanted behavior', exact: true });
  await up.click();
  await expect(up).toHaveAttribute('aria-pressed', 'true');
  await expect(gate).toHaveCount(0);
  await expect(page.locator('.comment-thread')).toHaveCount(2);
  await expect(page.locator('.vote-bar')).toBeVisible();
  await expect(page.getByLabel('Add a comment', { exact: true })).toBeVisible();
  await up.click();
  await page.reload();
  await expect(page.locator('.discussion-gate')).toBeVisible();
});

test('issue page shows its topic above the title, linking back to that filter', async ({
  page,
  request,
}) => {
  await request.post('http://127.0.0.1:54331/__test/activity', {
    data: { action: 'topics' },
  });
  await page.goto('/issues/p4?topic=fixture-citations');
  await page
    .locator('.issue-summary')
    .first()
    .getByRole('link', { name: 'View more details', exact: true })
    .click();
  const topic = page.locator('.issue-header .issue-topic');
  await expect(topic).toHaveText('Topic: Citation checks');
  await expect(topic).toHaveAttribute(
    'href',
    '/issues/p4?topic=fixture-citations',
  );
  const topicBox = await topic.boundingBox();
  const titleBox = await page.locator('.issue-header h1').boundingBox();
  expect(topicBox!.y).toBeLessThan(titleBox!.y);
  await page.goto('/issues/' + id);
  await expect(page.locator('.issue-header .issue-topic')).toHaveCount(0);
});
