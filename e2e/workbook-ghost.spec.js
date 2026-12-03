// End-to-end tests for both apps, run against a static server (see playwright.config.js).
import { test, expect } from '@playwright/test';

const WEEKLY_URL = '/apps/weekly-log/';
const HANDOVER_URL = '/apps/handover-pack/';

// Answers the question currently on screen and clicks Next/Finish.
async function answerCurrent(page, text) {
  await page.locator('textarea.answer').fill(text);
  await page.locator('#app button.btn', { hasText: /^(Next|Finish)$/ }).click();
}

// Answers every question in order. Returns when the last answer is submitted.
async function answerAll(page, count, makeText) {
  for (let i = 0; i < count; i++) {
    await expect(page.locator('.progress')).toHaveText(`${i + 1} of ${count}`);
    await answerCurrent(page, makeText(i));
  }
}

// Completes one weekly-log session from the home screen (or the first question).
async function completeWeeklySession(page, makeText) {
  const newSession = page.getByRole('button', { name: 'New session' });
  if (await newSession.isVisible()) await newSession.click();
  await answerAll(page, 4, makeText);
  await expect(page.getByRole('heading', { name: 'Weekly Summary' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto(WEEKLY_URL);
  await page.evaluate(() => localStorage.clear());
});

test('13.1 weekly-log summary renders all four sections', async ({ page }) => {
  await page.goto(WEEKLY_URL);
  await completeWeeklySession(page, (i) => (i === 1 ? 'Review is pending' : `Answer ${i + 1}`));

  for (const title of ['Date Range', 'Questions & Answers', 'Unanswered Questions', 'Gaps']) {
    await expect(page.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
  }
  await expect(page.locator('.qa-answer').first()).toHaveText('Answer 1');
  await expect(page.locator('.gap-text')).toContainText('Review is pending');
});

test('13.2 weekly-log JSON export filename and content', async ({ page }) => {
  await page.goto(WEEKLY_URL);
  // Seed an active glossary entry, then reload so the app reads it.
  await page.evaluate(() =>
    localStorage.setItem(
      'wbg_weekly-log_glossary',
      JSON.stringify([{ term: 'SLA', definition: 'Service level agreement' }]),
    ),
  );
  await page.reload();

  // Complete two sessions so the export must contain all of them.
  await completeWeeklySession(page, (i) => `Export answer ${i + 1}`);
  await page.getByRole('button', { name: 'Back to home' }).click();
  await page.getByRole('button', { name: 'New session' }).click();
  await page.getByRole('button', { name: 'Start new blank' }).click();
  await completeWeeklySession(page, (i) => `Second answer ${i + 1}`);
  await page.getByRole('button', { name: 'Back to home' }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export data' }).click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toMatch(/^worklog-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const { readFile } = await import('node:fs/promises');
  const data = JSON.parse(await readFile(path, 'utf8'));
  expect(data.sessions).toHaveLength(2);
  for (const session of data.sessions) expect(session.summary.qa).toHaveLength(4);
  const firstResponses = data.sessions.map((s) => s.summary.qa[0].response).sort();
  expect(firstResponses).toEqual(['Export answer 1', 'Second answer 1']);
  expect(data.glossary).toEqual([{ term: 'SLA', definition: 'Service level agreement' }]);

  // The filename date must match the exportedAt date in the file.
  expect(download.suggestedFilename()).toBe(`worklog-${data.exportedAt}.json`);
});

test('13.3 handover-pack restart clears HP data and resets the form', async ({ page }) => {
  await page.goto(HANDOVER_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // Seed a weekly-log key to prove restart does not touch other apps.
  await page.evaluate(() => localStorage.setItem('wbg_weekly-log_other_0', '"keep"'));

  await answerAll(page, 6, (i) => `HP answer ${i + 1}`);
  await expect(page.getByRole('heading', { name: 'Handover Pack Summary' })).toBeVisible();
  const before = await page.evaluate(
    () => Object.keys(localStorage).filter((k) => k.startsWith('wbg_handover-pack_')).length,
  );
  expect(before).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Yes, delete and restart' }).click();

  await expect(page.locator('.progress')).toHaveText('1 of 6');
  await expect(page.locator('textarea.answer')).toHaveValue('');
  const after = await page.evaluate(() => ({
    hp: Object.keys(localStorage).filter((k) => k.startsWith('wbg_handover-pack_')).length,
    other: localStorage.getItem('wbg_weekly-log_other_0'),
  }));
  expect(after.hp).toBe(0);
  expect(after.other).toBe('"keep"');
});

test('13.3 handover-pack restart cancel keeps data and returns to summary', async ({ page }) => {
  await page.goto(HANDOVER_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await answerAll(page, 6, (i) => `HP answer ${i + 1}`);
  await expect(page.getByRole('heading', { name: 'Handover Pack Summary' })).toBeVisible();
  const countHp = () =>
    page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('wbg_handover-pack_')).length);
  const before = await countHp();

  await page.getByRole('button', { name: 'Restart' }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();

  await expect(page.getByRole('heading', { name: 'Handover Pack Summary' })).toBeVisible();
  expect(await countHp()).toBe(before);
});

test('13.4 unavailable localStorage shows banner and session works in memory', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await page.goto(WEEKLY_URL);

  await expect(page.locator('#banner')).toContainText('browser storage is unavailable');
  await completeWeeklySession(page, (i) => `Memory answer ${i + 1}`);
  await expect(page.locator('#banner')).toBeVisible();
  await expect(page.locator('.qa-answer').first()).toHaveText('Memory answer 1');
});

