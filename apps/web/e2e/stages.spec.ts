import { test, expect } from '@playwright/test';
import { addEndpoint, authenticate, createProject, msg } from './helpers';

/**
 * A stage is the one thing in the editor that is not in the document: it saves on change,
 * outside the save bar, and it survives a reload without anything being written to the file. Both
 * halves of that are only observable through the real app.
 */

/** A project with two saved endpoints — saved, because a stage needs the id a save mints. */
async function projectWithTwoEndpoints(page: import('@playwright/test').Page) {
  const name = `Stage ${Date.now()}`;
  await authenticate(page);
  await createProject(page, name);

  for (const path of ['/orders', '/drafts']) {
    await addEndpoint(page, 'get', path);
  }
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  return name;
}

/** Mark one endpoint's stage over the API, as another author would. */
async function stageOverApi(page: import('@playwright/test').Page, path: string, stage: string) {
  const projectId = new URL(page.url()).pathname.split('/')[2];
  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  const headers = { Authorization: `Bearer ${tok}` };
  const listed = await (await page.request.get(`/api/projects/${projectId}/operations`, { headers })).json();
  const op = listed.operations.find((o: { path: string }) => o.path === path);
  const res = await page.request.patch(`/api/projects/${projectId}/operations/${op.opId}/status`, {
    headers,
    data: { stage },
  });
  expect(res.ok()).toBeTruthy();
  return { projectId, headers };
}

test('a stage is set on the endpoint, shows in the outline, and outlives a reload', async ({ page }) => {
  await projectWithTwoEndpoints(page);

  await page.getByLabel('open-op-get-/orders').click();
  const picker = page.getByLabel('op-stage');
  await expect(picker).toBeEnabled();
  await expect(picker).toHaveValue('design');
  await picker.selectOption('released');

  // The outline row's dot follows the picker — the two read the same store, not two copies.
  const row = page.getByLabel('open-op-get-/orders');
  await expect(row.locator('[aria-label="stage-released"]')).toBeVisible();
  await expect(page.getByLabel('open-op-get-/drafts').locator('[aria-label="stage-design"]')).toBeVisible();

  // No document changed, so there is nothing to save — and after a reload the stage is still there,
  // which is what proves it was persisted rather than held in the page.
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await page.reload();
  await page.getByLabel('open-op-get-/orders').click();
  await expect(page.getByLabel('op-stage')).toHaveValue('released');
});

test('an endpoint can be staged before it has ever been saved', async ({ page }) => {
  await projectWithTwoEndpoints(page);

  await addEndpoint(page, 'get', '/fresh');

  // No id yet — the picker mints one into the document rather than making the author save first.
  await page.getByLabel('op-stage').selectOption('developing');
  await expect(page.getByLabel('open-op-get-/fresh').locator('[aria-label="stage-developing"]')).toBeVisible();

  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 2 }))).toBeVisible();

  // The save carried the minted id, so the stage set beforehand is still the one attached to it.
  await page.reload();
  await page.getByLabel('open-op-get-/fresh').click();
  await expect(page.getByLabel('op-stage')).toHaveValue('developing');
});

// A stage is not in the document, so nothing about it moves the file's version — the editor has
// to ask for it separately or it shows last hour's board forever.
test('a stage another author set arrives when the selection changes', async ({ page }) => {
  await projectWithTwoEndpoints(page);
  await stageOverApi(page, '/orders', 'released');

  const row = page.getByLabel('open-op-get-/orders');
  await expect(row.locator('[aria-label="stage-design"]')).toBeVisible(); // nothing has asked yet
  await page.getByRole('button', { name: 'Info' }).click();
  await expect(row.locator('[aria-label="stage-released"]')).toBeVisible();
});

test('a duplicated endpoint does not inherit the original’s stage', async ({ page }) => {
  await projectWithTwoEndpoints(page);

  await page.getByLabel('open-op-get-/orders').click();
  await page.getByLabel('op-stage').selectOption('released');

  await page.getByLabel('open-op-get-/orders').hover();
  await page.getByLabel('duplicate-op').first().click();
  await expect(page.getByLabel('op-stage')).toHaveValue('design');
});

test('the released-only export leaves the unreleased endpoints out', async ({ page }) => {
  await projectWithTwoEndpoints(page);

  await page.getByLabel('open-op-get-/orders').click();
  await page.getByLabel('op-stage').selectOption('released');
  await expect(page.getByLabel('open-op-get-/orders').locator('[aria-label="stage-released"]')).toBeVisible();

  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Export', exact: true }).click();
  await dialog.getByLabel(/Exclude unreleased endpoints/).check();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Export .yaml' }).click(),
  ]);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(c as Buffer);
  const yaml = Buffer.concat(chunks).toString('utf8');

  expect(yaml).toContain('/orders');
  expect(yaml).not.toContain('/drafts');
});

// A stage read is fired whenever the selection moves, so one is often still in flight when the
// picker is used. Its answer predates the pick and must not be allowed to replace it.
test('a stage set while a stage read is in flight survives it', async ({ page }) => {
  await projectWithTwoEndpoints(page);

  // Answered by the server now, delivered late: exactly a read whose answer predates the pick.
  await page.route('**/api/projects/*/operations/status', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    const body = await res.text();
    await new Promise((r) => setTimeout(r, 2000));
    return route.fulfill({ response: res, body });
  });

  // Selecting the endpoint starts the read; the pick lands while it is still open.
  await page.getByLabel('open-op-get-/orders').click();
  await page.getByLabel('op-stage').selectOption('released');
  const dot = page.getByLabel('open-op-get-/orders').locator('[aria-label="stage-released"]');
  await expect(dot).toBeVisible();

  await page.waitForTimeout(3000); // past the held read
  await expect(dot).toBeVisible();
});

test('the stage picker sits in the item header on every tab', async ({ page }) => {
  await projectWithTwoEndpoints(page);
  await page.getByLabel('open-op-get-/orders').click();

  await page.getByLabel('tab-docs').click();
  await page.getByLabel('op-stage').selectOption('pending_release');
  await expect(page.getByLabel('open-op-get-/orders').locator('[aria-label="stage-pending_release"]')).toBeVisible();

  await page.getByLabel('tab-edit').click();
  await expect(page.getByLabel('op-stage')).toHaveValue('pending_release');
  await expect(page.getByLabel('op-stage', { exact: true })).toHaveCount(1);
});

// Stages used to be loaded for editors only.
test('a viewer sees every endpoint’s stage but cannot change it', async ({ page }) => {
  const name = await projectWithTwoEndpoints(page);
  const { projectId, headers } = await stageOverApi(page, '/orders', 'released');

  const viewer = `stv${Date.now()}`;
  const created = await page.request.post('/api/users', { headers, data: { username: viewer } });
  expect(created.ok()).toBeTruthy();
  const { password } = await created.json();
  const added = await page.request.post(`/api/projects/${projectId}/members`, {
    headers,
    data: { username: viewer, role: 'viewer' },
  });
  expect(added.ok()).toBeTruthy();

  await page.evaluate(() => localStorage.removeItem('apione-token'));
  await page.goto('/');
  await page.getByLabel('auth-username').fill(viewer);
  await page.getByLabel('auth-password').fill(password);
  await page.getByLabel('auth-submit').click();
  await page.getByText(name).click();

  const orders = page.getByLabel('open-op-get-/orders');
  await expect(orders.locator('[aria-label="stage-released"]')).toBeVisible();
  await expect(page.getByLabel('open-op-get-/drafts').locator('[aria-label="stage-design"]')).toBeVisible();

  await orders.click();
  await expect(page.getByLabel('op-stage-label')).toHaveText(msg('stage_released'));
  await expect(page.getByLabel('op-stage', { exact: true })).toHaveCount(0);
});
