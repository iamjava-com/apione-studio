import { test, expect } from '@playwright/test';
import { addEndpoint, authenticate, createProject, drag, msg, openOp } from './helpers';

// The tab is part of the URL and outlives the selection: moving to another endpoint keeps it. An
// item that has no such tab shows the default, and the next endpoint opens on the tab again.
test('the open tab follows the selection, and an item without it shows Edit', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Tabs ${Date.now()}`);
  await addEndpoint(page, 'get', '/orders');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  await openOp(page, 'get', '/hello');
  await page.getByLabel('tab-mock').click();
  await expect(page).toHaveURL(/tab=mock/);
  await openOp(page, 'get', '/orders');
  await expect(page.getByLabel('tab-mock')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Auto mock is serving this endpoint')).toBeVisible();

  // Info has no Mock view: the tab greys out, Info opens on Edit, and the URL still asks for Mock.
  await page.getByRole('button', { name: 'Info' }).click();
  await expect(page.getByLabel('Title')).toBeVisible();
  await expect(page.getByLabel('tab-mock')).toBeDisabled();
  await openOp(page, 'get', '/hello');
  await expect(page.getByLabel('tab-mock')).toHaveAttribute('aria-selected', 'true');
});

// Source is the whole file; leaving it goes back to the tab it was opened from.
test('Source opens the whole file and returns to the tab it came from', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Source ${Date.now()}`);
  await page.getByLabel('Title').fill('Through the source');
  await page.getByLabel('Title').press('Tab');
  await page.getByLabel('tab-docs').click();

  await page.getByLabel('source-view').click();
  await expect(page.locator('.monaco-editor').first()).toContainText('Through the source');
  await expect(page.getByLabel('tab-docs')).toHaveAttribute('aria-selected', 'false');
  await page.getByLabel('source-view').click();
  await expect(page.getByLabel('tab-docs')).toHaveAttribute('aria-selected', 'true');
});

// 1.x linked each view as its own path; those links still open the same view.
test('a 1.x mode link opens the same view under the new URL', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Legacy ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  const id = new URL(page.url()).pathname.split('/')[2];

  await page.goto(`/p/${id}/mock?sel=op:get:%2Fhello`);
  await expect(page).toHaveURL(new RegExp(`/p/${id}\\?sel=op:get:%2Fhello&tab=mock$`));
  await expect(page.getByText('Auto mock is serving this endpoint')).toBeVisible();
});

// Spec edits and mock code are saved in different places. Each marks its tab while anything of its
// kind is unsaved anywhere, and marks the outline rows only while its tab is open.
test('unsaved edits mark their tab and, in that tab, their rows', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Marks ${Date.now()}`);
  await addEndpoint(page, 'get', '/orders');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  const ordersRow = page.getByLabel('path-/orders');
  const helloRow = page.getByLabel('path-/hello');
  await openOp(page, 'get', '/orders');
  await page.getByLabel(msg('fSummary'), { exact: true }).fill('List orders');
  await page.getByLabel(msg('fSummary'), { exact: true }).press('Tab');
  await expect(page.getByLabel('changed-edit')).toBeVisible();
  await expect(ordersRow.getByLabel('item-changed')).toBeVisible();
  await expect(helloRow.getByLabel('item-changed')).toHaveCount(0);

  // Mock code on another endpoint: its own tab and row mark, and the spec marks step aside.
  await openOp(page, 'get', '/hello');
  await page.getByLabel('tab-mock').click();
  await page.getByRole('button', { name: 'Scripted', exact: true }).click();
  await page.locator('.monaco-editor').first().click();
  await page.keyboard.type('// draft');
  await expect(page.getByLabel('changed-mock')).toBeVisible();
  await expect(page.getByLabel('changed-edit')).toBeVisible(); // /orders, still unsaved
  await expect(helloRow.getByLabel('mock-draft')).toBeVisible();
  await expect(ordersRow.getByLabel('item-changed')).toHaveCount(0);

  // Saving the spec clears its marks; the mock draft is still there to save on its own.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(msg('saved', { version: 2 }))).toBeVisible();
  await expect(page.getByLabel('changed-edit')).toHaveCount(0);
  await page.getByLabel('tab-edit').click();
  await expect(page.getByLabel('item-changed')).toHaveCount(0);
  await expect(page.getByLabel('changed-mock')).toBeVisible();
});

// A rename in the editor keeps the operation's id, so its mock stays reachable before the save.
test('an endpoint renamed but not saved still opens its mock', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Rename mock ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  await openOp(page, 'get', '/hello');
  await page.getByLabel('op-path').fill('/greeting');
  await page.getByLabel('op-path').press('Enter');
  await page.getByLabel('tab-mock').click();
  await expect(page.getByText('Auto mock is serving this endpoint')).toBeVisible();
});

test('the version opens and closes History', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Version ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  await page.getByLabel('toggle-history').click();
  await expect(page.getByLabel('compare-base')).toBeVisible();
  await page.getByLabel('toggle-history').click();
  await expect(page.getByLabel('compare-base')).toBeHidden();
});

// "Edited since the save" is not "differs from the save": an edit undone by hand leaves nothing to
// save, and nothing should still say there is. Reordering, though, is a change with no item edited.
test('an edit undone by hand clears the marks and the Save button; a reorder does not', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Undo by hand ${Date.now()}`);
  await addEndpoint(page, 'get', '/orders');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();

  const summary = page.getByLabel(msg('fSummary'), { exact: true });
  await openOp(page, 'get', '/hello');
  await summary.fill('Say hi');
  await summary.press('Tab');
  await expect(page.getByLabel('changed-edit')).toBeVisible();
  await summary.fill('Say hello');
  await summary.press('Tab');
  await expect(page.getByLabel('changed-edit')).toHaveCount(0);
  await expect(page.getByLabel('item-changed')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();

  await drag(
    page,
    page.getByLabel('path-/orders').getByLabel('drag-handle').first(),
    page.getByLabel('open-op-get-/hello', { exact: true }),
  );
  await expect(page.getByLabel('changed-edit')).toBeVisible();
  await expect(page.getByLabel('item-changed')).toHaveCount(0);
});
