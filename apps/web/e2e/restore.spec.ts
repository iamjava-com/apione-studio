import { test, expect, type Locator } from '@playwright/test';
import { authenticate, createProject, msg } from './helpers';

// Restore is append-only: the restored content lands as a NEW version on top (the ledger never
// rewinds), and the editor reloads onto it.
test('restoring v1 brings its content back as a new version on top', async ({ page }) => {
  const name = `Restore ${Date.now()}`;
  await authenticate(page);
  await createProject(page, name);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  // v2: retitle the API (the starter seeded v1's title with the project name).
  await page.getByLabel('Title').fill('Second Draft');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 2 }))).toBeVisible();

  // History: pick v1 — only a version behind the head offers the restore button.
  await page.getByLabel('tool-history').click();
  await page.getByRole('button', { name: /^v1 / }).click();
  await page.getByRole('button', { name: msg('restoreTo', { v: 1 }) }).click();
  await page.getByLabel('confirm-ok').click();

  // v3 appears, marked as restored from v1 — and v2 stays in history untouched.
  const v3row = page.getByRole('button', { name: /^v3 / });
  await expect(v3row).toContainText(msg('authorRestore', { v: 1 }));
  await expect(page.getByRole('button', { name: /^v2 / })).toBeVisible();

  // The editor reloaded onto the new head: v3 is "current", the title is v1's again, and there
  // is nothing unsaved — a restore is a server-side write, not a local edit.
  await expect(v3row).toContainText(msg('current'));
  await expect(page.getByLabel('Title')).toHaveValue(name);
  await expect(page.getByLabel('unsaved')).toBeHidden();
});

// Opening the inspect panel must not remount the workspace (that re-parses the spec and freezes the
// tab on a large one). The YAML view is editor state, so it survives only if the editor did.
test('opening history leaves the editor as it was', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `History mount ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  await page.getByRole('button', { name: 'YAML', exact: true }).click();
  await expect(page.locator('.monaco-editor').first()).toBeVisible();

  // The outline keeps its width through open and close: the tool panel takes from the editor.
  const outline = page.locator('[data-panel]').first();
  const outlineWidth = (await outline.boundingBox())!.width;
  expect(outlineWidth).toBeGreaterThan(100);

  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  await expect(page.locator('.monaco-editor').first()).toBeVisible();
  expect((await outline.boundingBox())!.width).toBeCloseTo(outlineWidth, 0);

  await page.getByLabel('close-tool').click();
  await expect(page.getByLabel('compare-base')).toBeHidden();
  await expect(page.locator('.monaco-editor').first()).toBeVisible();
  expect((await outline.boundingBox())!.width).toBeCloseTo(outlineWidth, 0);
});

// The panel cannot be dragged shut: that would close the tool mid-drag, and dragging back would
// reopen it empty. The divider stops at the panel's minimum.
test('the history panel cannot be dragged shut', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `History drag ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();

  const panel = page.locator('[data-panel]').last();
  const sep = page.locator('[data-separator]').last();
  const box = (await sep.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 2000, box.y + box.height / 2, { steps: 10 });
  // Still down: drag back a little — this is where a collapsible panel would reopen empty.
  await page.mouse.move(box.x + 1900, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();

  await expect(page.getByLabel('compare-base')).toBeVisible();
  const group = (await page.locator('[data-group]').first().boundingBox())!;
  expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(group.width * 0.16 - 1);

  // Closing still takes it to zero width, and reopening brings it back.
  await page.getByLabel('close-tool').click();
  await expect(page.getByLabel('compare-base')).toBeHidden();
  expect((await panel.boundingBox())!.width).toBeLessThan(1);
  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(group.width * 0.16 - 1);
});

// The tool panel takes its width from the editor, not the outline — including after the outline
// was dragged to a width of the user's choosing.
test('opening history keeps the outline at the width it was dragged to', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Outline width ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  const outline = page.locator('[data-panel]').first();
  const sep = page.locator('[data-separator]').first();
  const box = (await sep.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  const dragged = (await outline.boundingBox())!.width;
  expect(dragged).toBeGreaterThan(box.x + 100);

  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  await expect.poll(async () => (await outline.boundingBox())!.width).toBeCloseTo(dragged, 0);
  await page.getByLabel('close-tool').click();
  await expect(page.getByLabel('compare-base')).toBeHidden();
  await expect.poll(async () => (await outline.boundingBox())!.width).toBeCloseTo(dragged, 0);
});

// Switching modes unmounts the design canvas; coming back rebuilds its layout from what the user
// left, not from the panels' defaults. A dragged history width also survives closing the panel.
test('the dragged outline and history widths survive closing the panel and a trip to Mock', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Mode trip ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  const drag = async (separator: Locator, dx: number) => {
    const b = (await separator.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  };
  const outline = page.locator('[data-panel]').first();
  const tool = page.locator('[data-panel]').last();
  const width = async (panel: Locator) => (await panel.boundingBox())!.width;

  const before = await width(outline);
  await drag(page.locator('[data-separator]').first(), 120);
  const outlineWidth = await width(outline);
  expect(outlineWidth).toBeGreaterThan(before + 100);

  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  const opened = await width(tool);
  await drag(page.locator('[data-separator]').last(), -100);
  const toolWidth = await width(tool);
  expect(toolWidth).toBeGreaterThan(opened + 80);

  await page.getByLabel('close-tool').click();
  await expect(page.getByLabel('compare-base')).toBeHidden();
  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  await expect.poll(() => width(tool)).toBeCloseTo(toolWidth, 0);

  await page.getByRole('button', { name: 'Mock', exact: true }).click();
  await expect(page.getByLabel('tool-history')).toBeHidden();
  await page.getByRole('button', { name: 'Design', exact: true }).click();

  await expect(page.getByLabel('compare-base')).toBeVisible();
  await expect.poll(() => width(outline)).toBeCloseTo(outlineWidth, 0);
  await expect.poll(() => width(tool)).toBeCloseTo(toolWidth, 0);
});
