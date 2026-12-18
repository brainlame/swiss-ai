import { test, expect } from '@playwright/test';
import { signin, send } from './helpers';
test.beforeEach(async ({ request }) => {
  expect((await request.post('http://127.0.0.1:54331/__test/reset')).ok()).toBe(
    true,
  );
});
test('Continue opens the form with the whole conversation; optional selection preserves text and immutable evidence', async ({
  page,
}) => {
  await signin(page);
  for (const text of ['hello', 'password', 'photosynthesis'])
    await send(page, text);
  const full = await page.locator('.chat-message p').allTextContents();
  await page.getByLabel('Message', { exact: true }).fill('My unsent draft');
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page).toHaveURL('/submit?source=chatbot');
  await expect(page.locator('.evidence-bubble p')).toHaveText(full);
  await expect(page.locator('.selection-controls')).toHaveCount(0);
  await page
    .locator('#description')
    .fill('Description survives selecting evidence.');
  await page.locator('#issue-title').fill('A selected chat moment');
  await page.locator('#issue-tags').fill('privacy, helpfulness');
  await page
    .getByRole('radio', { name: 'Wanted behavior', exact: true })
    .check();
  await page
    .getByRole('button', { name: 'Choose messages to include', exact: true })
    .click();
  await expect(page).toHaveURL('/chatbot?select=messages');
  await expect(page.getByLabel('First exchange')).toHaveValue('0');
  await expect(page.getByLabel('Last exchange')).toHaveValue('2');
  await page.getByLabel('First exchange').selectOption('1');
  await page.getByLabel('Last exchange').selectOption('1');
  await expect(page.locator('.included-message')).toHaveCount(2);
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page.locator('.evidence-bubble p')).toHaveText(full.slice(2, 4));
  await expect(page.locator('#description')).toHaveValue(
    'Description survives selecting evidence.',
  );
  await expect(page.locator('#issue-title')).toHaveValue(
    'A selected chat moment',
  );
  await expect(page.locator('#issue-tags')).toHaveValue('privacy, helpfulness');
  await expect(
    page.getByRole('radio', { name: 'Wanted behavior', exact: true }),
  ).toBeChecked();
  await expect(
    page
      .getByRole('region', { name: 'Attached conversation' })
      .locator('input,textarea'),
  ).toHaveCount(0);
  let submitted: any;
  await page.route('**/api/save', async (route) => {
    submitted = route.request().postDataJSON();
    await route.continue();
  });
  await page.getByRole('button', { name: 'Submit issue', exact: true }).click();
  await expect(page).toHaveURL(/\/issues\/[a-f0-9-]+$/);
  expect(submitted.transcript.map((m: any) => m.text)).toEqual(
    full.slice(2, 4),
  );
  await expect(page.locator('.evidence-bubble p')).toHaveText(full.slice(2, 4));
  await expect(page.locator('.detail-top')).toContainText('Name not set');
  await expect(page.locator('.detail-top time')).toBeVisible();
});
test('Back from selection keeps the original attachment, and Back to chat restores full history without opening selection', async ({
  page,
}) => {
  await signin(page);
  for (const text of ['hello', 'second', 'third']) await send(page, text);
  await page.getByLabel('Message', { exact: true }).fill('Unsent text');
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await page.locator('#description').fill('Preserve my draft.');
  await page
    .getByRole('button', { name: 'Choose messages to include', exact: true })
    .click();
  await page.getByLabel('First exchange').selectOption('2');
  await page.goBack();
  await expect(page.locator('.evidence-bubble')).toHaveCount(6);
  await expect(page.locator('#description')).toHaveValue('Preserve my draft.');
  await page.getByRole('button', { name: 'Back to chat', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(6);
  await expect(page.locator('.selection-controls')).toHaveCount(0);
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue(
    'Unsent text',
  );
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.chat-message')).toHaveCount(8);
  await page
    .getByRole('button', { name: 'Continue to issue', exact: true })
    .click();
  await expect(page.locator('.evidence-bubble')).toHaveCount(8);
  await expect(page.locator('#description')).toHaveValue('Preserve my draft.');
});
test('all prototypes omit issue author/date from previews and use wanted/unwanted labels', async ({
  page,
}) => {
  for (const variant of ['', '/p2', '/p3', '/p4', '/p5']) {
    await page.goto('/issues' + variant);
    await expect(page.locator('.issue-summary')).toHaveCount(10);
    await expect(
      page.locator('.issue-summary .case-meta, .issue-summary > time'),
    ).toHaveCount(0);
    await expect(
      page.locator('.issue-summary .behavior-label').nth(1),
    ).toHaveText('Unwanted behavior');
    await expect(page.locator('.issue-summary')).not.toContainText([
      'Good response',
    ]);
  }
});
