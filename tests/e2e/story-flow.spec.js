// End-to-end tests for the story flow and the Vowkeeper (weekly-log app).
// Optional: run on demand with `npx playwright test tests/e2e/story-flow.spec.js`.
import { test, expect } from '@playwright/test';

const WEEKLY_URL = '/weekly-log/';

const VOW_ONE = 'I promised Meena the totals by Friday.';
const VOW_TWO = 'I will send the handover notes by Monday.';
const PLAIN = 'Bank file upload is pending.';

// The page that is currently on screen.
const current = (page) => page.locator('.book > .page.on');

// Clicks a main button (Knock, Next chapter, Test the gate) on the visible page.
async function clickNext(page, name) {
  await current(page).getByRole('button', { name }).click();
}

// Types into the answer box of the visible chapter page.
async function typeAnswer(page, text) {
  await current(page).locator('textarea').fill(text);
}

// Asserts which chapter is on screen (1 to 4).
async function expectChapter(page, number) {
  await expect(current(page).locator('.chap')).toHaveText(`Chapter ${number} of 4`);
}

// Opens the gate, then fills chapters 1 and 2 and stops on chapter 3.
async function reachChapterThree(page, answerOne, answerTwo) {
  await clickNext(page, 'Knock on the gate');
  await expectChapter(page, 1);
  await typeAnswer(page, answerOne);
  await clickNext(page, 'Next chapter');
  await expectChapter(page, 2);
  await typeAnswer(page, answerTwo);
  await clickNext(page, 'Next chapter');
  await expectChapter(page, 3);
}

// Reads the stored resolved-vow records for the weekly-log app.
async function readStoredVows(page) {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => /^wbg_weekly-log_.*_vows$/.test(k));
    return key ? JSON.parse(localStorage.getItem(key)) : null;
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto(WEEKLY_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('14.1 only one page is visible at a time and pages slide in order', async ({ page }) => {
  const pages = page.locator('.book > .page');
  await expect(pages).toHaveCount(6);
  await expect(page.locator('.book > .page:visible')).toHaveCount(1);
  await expect(current(page).getByRole('heading', { name: 'The gate is sealed' })).toBeVisible();

  await clickNext(page, 'Knock on the gate');
  for (const chapter of [1, 2, 3, 4]) {
    await expectChapter(page, chapter);
    await expect(page.locator('.book > .page:visible')).toHaveCount(1);
    // Earlier pages sit to the left, later pages have not slid in yet.
    await expect(pages.nth(chapter)).toHaveClass(/\bon\b/);
    await expect(pages.nth(chapter - 1)).toHaveClass(/\bleft\b/);
    await expect(pages.nth(chapter - 1)).toHaveAttribute('aria-hidden', 'true');
    if (chapter < 4) await clickNext(page, 'Next chapter');
  }

  await clickNext(page, 'Test the gate');
  await expect(current(page).getByRole('heading', { name: 'The gate test' })).toBeVisible();
  await expect(page.locator('.book > .page:visible')).toHaveCount(1);

  // Going back slides the other way: chapter 4 is current, the gate test is no longer "left".
  await page.locator('.book > .page.on').getByRole('button', { name: /Go back to chapter 4/ }).click();
  await expectChapter(page, 4);
  await expect(pages.nth(5)).not.toHaveClass(/\bleft\b/);
});

test('14.2 the Vowkeeper peeks while typing a vow, not for a plain sentence', async ({ page }) => {
  await clickNext(page, 'Knock on the gate');
  const panel = page.getByRole('dialog', { name: 'The Vowkeeper' });

  await typeAnswer(page, PLAIN);
  await expect(page.locator('.vk.on')).toHaveCount(0);

  await typeAnswer(page, `${PLAIN} ${VOW_ONE}`);
  await expect(page.locator('.vk.on')).toHaveCount(1);
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Meena');
  await expect(panel).toContainText('keyword matching');
  // Focus stays in the answer box while the panel peeks.
  await expect(current(page).locator('textarea')).toBeFocused();

  // A peek opened by typing hides by itself after about 5 seconds.
  await expect(page.locator('.vk.on')).toHaveCount(0, { timeout: 9000 });
});

test('14.3 leaving chapter 3 is blocked while a vow is unresolved', async ({ page }) => {
  await reachChapterThree(page, VOW_ONE, PLAIN);
  await typeAnswer(page, PLAIN);
  await clickNext(page, 'Next chapter');

  await expectChapter(page, 3);
  const panel = page.getByRole('dialog', { name: 'The Vowkeeper' });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Meena');
  await expect(panel.getByRole('button', { name: 'Keep my vow' })).toBeFocused();
  // The blocking panel does not time out.
  await page.waitForTimeout(6000);
  await expect(panel).toBeVisible();
  await expectChapter(page, 3);
});

test('14.4 keep and release are saved, resolve the vow, and unblock chapter 3', async ({ page }) => {
  await reachChapterThree(page, VOW_ONE, VOW_TWO);
  await typeAnswer(page, PLAIN);
  await clickNext(page, 'Next chapter');
  await expectChapter(page, 3);

  const panel = page.getByRole('dialog', { name: 'The Vowkeeper' });
  await expect(panel).toContainText('Meena');
  await panel.getByRole('button', { name: 'Keep my vow' }).click();
  // The next unresolved vow is shown; the first one is never listed again.
  await expect(panel).toContainText('handover notes');
  await expect(panel).not.toContainText('Meena');
  await panel.getByRole('button', { name: 'Release it' }).click();
  await expect(page.locator('.vk.on')).toHaveCount(0);

  const stored = await readStoredVows(page);
  expect(stored).toHaveLength(2);
  const byText = (needle) => stored.find((v) => v.text.includes(needle));
  expect(byText('Meena').resolution).toBe('kept');
  expect(byText('handover notes').resolution).toBe('released');

  await clickNext(page, 'Next chapter');
  await expectChapter(page, 4);
});

test('14.5 gate opens after all vows are resolved; summary lists kept and released', async ({ page }) => {
  await reachChapterThree(page, VOW_ONE, VOW_TWO);
  await typeAnswer(page, PLAIN);
  await clickNext(page, 'Next chapter');
  const panel = page.getByRole('dialog', { name: 'The Vowkeeper' });
  await panel.getByRole('button', { name: 'Keep my vow' }).click();
  await panel.getByRole('button', { name: 'Release it' }).click();
  await clickNext(page, 'Next chapter');
  await expectChapter(page, 4);

  // Answer 4 is empty: the gate stays shut and names the missing chapter.
  await clickNext(page, 'Test the gate');
  await expect(page.locator('.gate.locked')).toHaveCount(1);
  await expect(page.locator('.gate-status')).toContainText('The gate is shut');
  await expect(page.locator('.reasons')).toContainText('Chapter 4 has no answer yet.');
  await expect(page.locator('.result')).toBeHidden();

  // Fill chapter 4 through the "go back" control, then test the gate again.
  await page.getByRole('button', { name: 'Go back to chapter 4' }).click();
  await expectChapter(page, 4);
  await typeAnswer(page, 'Ledger = the shared sheet we reconcile against');
  await clickNext(page, 'Test the gate');

  await expect(page.locator('.gate-status')).toContainText('The gate is open');
  await expect(page.locator('.gate.open')).toHaveCount(1);
  const summary = page.locator('.sum');
  await expect(summary).toContainText('totals by Friday');
  await expect(summary).toContainText(/totals by Friday[^\n]*\(kept\)/);
  await expect(summary).toContainText(/handover notes by Monday[^\n]*\(released\)/);
  await expect(summary).toContainText('keyword matching');
});

test('14.6 gate stays shut with an unresolved vow and opens once it is resolved', async ({ page }) => {
  // The normal buttons never reach the gate with a vow open (chapter 3 blocks
  // first), so this test mounts a second controller and jumps from chapter 1.
  await page.evaluate(async () => {
    const { createStoryController } = await import('/shared/index.js');
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    const questions = [1, 2, 3, 4].map((n) => ({ id: `q${n}`, text: `Question ${n}`, required: true }));
    window.__story = createStoryController(host, { appId: 'weekly-log', sessionId: 'e2e-gate', questions, accent: 'orange' });
  });

  await clickNext(page, 'Knock on the gate');
  const boxes = ['I will send the handover notes by Monday.', 'Two', 'Three', 'Four'];
  const goTo = (n) => page.evaluate((target) => window.__story.goToPage(target), n);
  await typeAnswer(page, boxes[0]);
  await clickNext(page, 'Next chapter');
  await typeAnswer(page, boxes[1]);
  await clickNext(page, 'Next chapter');
  await typeAnswer(page, boxes[2]);
  // Step back first: only leaving chapter 3 forward is blocked.
  await goTo(2);
  await goTo(4);
  await typeAnswer(page, boxes[3]);
  await goTo(5);

  await expect(page.locator('.gate.locked')).toHaveCount(1);
  await expect(page.locator('.reasons')).toContainText('Unresolved vow');
  await expect(page.locator('.result')).toBeHidden();
  // The Vowkeeper peeks on the gate page.
  const panel = page.getByRole('dialog', { name: 'The Vowkeeper' });
  await expect(panel).toBeVisible();

  await panel.getByRole('button', { name: 'Keep my vow' }).click();
  await expect(page.locator('.gate-status')).toContainText('The gate is open');
  await expect(page.locator('.gate.open')).toHaveCount(1);
  await expect(page.locator('.result')).toBeVisible();
});

test('14.7 reduced motion: transitions end at once and the blocking panel still waits', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();

  await clickNext(page, 'Knock on the gate');
  await expectChapter(page, 1);
  // Focus moves into the answer box right away instead of after the slide.
  await expect(current(page).locator('textarea')).toBeFocused({ timeout: 400 });
  const durations = await page.evaluate(() => {
    const node = document.querySelector('.book > .page.on');
    const style = getComputedStyle(node);
    return { transition: style.transitionDuration, animation: style.animationDuration };
  });
  expect(durations.transition.split(',').every((d) => parseFloat(d) === 0)).toBe(true);
  expect(durations.animation.split(',').every((d) => parseFloat(d) === 0)).toBe(true);

  // The Vowkeeper still works: peek on typing, block on leaving chapter 3.
  await typeAnswer(page, VOW_ONE);
  await expect(page.locator('.vk.on')).toHaveCount(1);
  await clickNext(page, 'Next chapter');
  await typeAnswer(page, PLAIN);
  await clickNext(page, 'Next chapter');
  await typeAnswer(page, PLAIN);
  await clickNext(page, 'Next chapter');
  await expectChapter(page, 3);
  await expect(page.locator('.vk.on')).toHaveCount(1);
});

test('14.8 no horizontal scroll at 320px on any page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.reload();

  // The page must be at scrollX 0, and the visible page and its contents must
  // sit inside the viewport. (documentElement.scrollWidth is not used: off-screen
  // pages and decorative fog lie outside the viewport, clipped by overflow-x.)
  const fits = () =>
    page.evaluate(() => {
      const noSideScroll = window.scrollX === 0;
      const box = document.querySelector('.book > .page.on').getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const inside = box.left >= -1 && box.right <= width + 1;
      const parts = document.querySelectorAll('.book > .page.on *');
      const spill = [...parts].some((n) => n.getBoundingClientRect().right > width + 1);
      return { noSideScroll, inside, spill: !spill };
    });

  await expect.poll(fits).toEqual({ noSideScroll: true, inside: true, spill: true });
  await clickNext(page, 'Knock on the gate');
  for (const chapter of [1, 2, 3, 4]) {
    await expectChapter(page, chapter);
    // Wait for the slide to end (the app focuses the answer box after it).
    // Typing mid-slide can shift the viewport sideways; see the report note.
    await expect(current(page).locator('textarea')).toBeFocused();
    await typeAnswer(page, `Plain answer ${chapter}`);
    await expect.poll(fits).toEqual({ noSideScroll: true, inside: true, spill: true });
    if (chapter < 4) await clickNext(page, 'Next chapter');
  }
  await clickNext(page, 'Test the gate');
  await expect(page.locator('.gate-status')).toContainText('The gate is open');
  await expect.poll(fits).toEqual({ noSideScroll: true, inside: true, spill: true });
});
