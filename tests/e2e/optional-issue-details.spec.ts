import { test, expect } from '@playwright/test';
import { signin, send } from './helpers';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('all optional details can be omitted and metadata edits persist safely', async ({
  page,
}) => {
  await signin(page);
  await send(page, 'hello');
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page.locator('#description')).toBeVisible();
  for (const field of ['#description', '#issue-title', '#issue-tags'])
    await expect(page.locator(field)).not.toHaveAttribute('required');
  await expect(page.locator('#improvement')).toHaveCount(0);
  const evidence = page.getByRole('region', { name: 'Attached conversation' });
  await expect(
    evidence.getByRole('button', { name: 'Choose messages to include' }),
  ).toBeVisible();
  await expect(evidence).toContainText('2 messages included');
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/[a-f0-9-]+$/);
  const detail = page.url();
  await expect(
    page.getByRole('heading', { name: 'Issue details', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Contributor’s description' }),
  ).toHaveCount(0);
  await page.getByRole('link', { name: 'Edit issue', exact: true }).click();
  await expect(page.locator('#description')).toHaveValue('');
  await page.locator('#issue-title').fill('My title <script>');
  await page
    .locator('#description')
    .fill('Describe the example and what I prefer, together.');
  await page.locator('#issue-tags').fill('Privacy, everyday help');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page).toHaveURL(detail);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'My title <script>',
  );
  await expect(page.locator('.citizen-text').first()).toHaveText(
    'Describe the example and what I prefer, together.',
  );
  await expect(page.getByRole('list', { name: 'Issue tags' })).toContainText(
    'Privacy',
  );
  await page.goto('/issues?q=' + encodeURIComponent('My title <script>'));
  await expect(page.locator('.issue-summary')).toHaveCount(1);
  await expect(page.locator('.issue-summary .prototype-tags li')).toHaveText([
    'Privacy',
    'everyday help',
  ]);
  await page.goto('/issues/p2?q=' + encodeURIComponent('My title <script>'));
  await expect(page.locator('.issue-summary .prototype-title')).toHaveText(
    'My title <script>',
  );
  await page.goto(detail);
  await page.reload();
  await page.getByRole('link', { name: 'Edit issue', exact: true }).click();
  await expect(page.locator('#issue-title')).toHaveValue('My title <script>');
  await expect(page.locator('#issue-tags')).toHaveValue(
    'Privacy, everyday help',
  );
  await page.locator('#issue-title').fill('');
  await page.locator('#description').fill('');
  await page.locator('#issue-tags').fill('');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Issue details',
  );
  await expect(page.getByRole('list', { name: 'Issue tags' })).toHaveCount(0);
  await page.goto('/issues/p2');
  const ownCard = page.locator('.issue-summary').filter({
    has: page.locator('a[href*="' + new URL(detail).pathname + '"]'),
  });
  await expect(ownCard.locator('.prototype-title')).toHaveText(
    'Untitled issue',
  );
  await page.goto('/issues');
  const tagCard = page.locator('.issue-summary').filter({
    has: page.locator('a[href*="' + new URL(detail).pathname + '"]'),
  });
  await expect(tagCard.locator('.prototype-tags')).toHaveCount(0);
  await page.goto(detail);
  await page.getByRole('button', { name: 'Delete issue', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Delete this issue?' });
  await expect(confirmation).toContainText(
    'Issue ' + new URL(detail).pathname.split('/').at(-1),
  );
  await confirmation
    .getByRole('button', { name: 'Keep issue', exact: true })
    .click();
});
test('selection is inside the attachment and preserves every optional field through validation and save failures', async ({
  page,
}) => {
  await signin(page);
  await send(page, 'hello');
  await send(page, 'second greeting');
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await page.locator('#issue-title').fill('An optional title');
  await page.locator('#description').fill('Combined explanation');
  await page.locator('#issue-tags').fill('one, two, three, four');
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('up to 3 tags');
  await page.locator('#issue-tags').fill('clarity, everyday help');
  await page
    .getByRole('region', { name: 'Attached conversation' })
    .getByRole('button', { name: 'Choose messages to include' })
    .click();
  await page.getByLabel('First exchange').selectOption('1');
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page.locator('#issue-title')).toHaveValue('An optional title');
  await expect(page.locator('#description')).toHaveValue(
    'Combined explanation',
  );
  await expect(page.locator('#issue-tags')).toHaveValue(
    'clarity, everyday help',
  );
  await expect(page.locator('.evidence-bubble')).toHaveCount(2);
  await page.route('**/api/save', (route) =>
    route.fulfill({
      status: 503,
      json: { message: 'Synthetic connection failure. Retry.' },
    }),
  );
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Synthetic connection failure',
  );
  await expect(page.locator('#issue-title')).toHaveValue('An optional title');
  await expect(page.locator('#description')).toHaveValue(
    'Combined explanation',
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
