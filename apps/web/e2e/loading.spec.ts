import { test, expect, type Route } from '@playwright/test';
import { authenticate, createProject, msg } from './helpers';

// Every wait shows itself on the control that started it, and that control refuses a second
// click until the first answer lands.

// Answer late, so the in-flight state is on screen long enough to assert.
async function slow(route: Route, ms: number) {
  const res = await route.fetch();
  const body = await res.text();
  await new Promise((r) => setTimeout(r, ms));
  return route.fulfill({ response: res, body });
}

test('a slow save marks the button busy, sends once, and the receipt clears itself', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `E2E Busy ${Date.now()}`);
  await page.getByLabel('Title').fill('My API');

  let writes = 0;
  await page.route('**/api/projects/*/files/*', (route) => {
    if (route.request().method() !== 'PUT') return route.continue();
    writes += 1;
    return slow(route, 1500);
  });

  const save = page.getByRole('button', { name: /^Sav(e|ing)/ });
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(save).toBeDisabled();

  const receipt = page.getByText(msg('saved', { version: 1 }));
  await expect(receipt).toBeVisible();
  expect(writes).toBe(1);
  await expect(save).not.toHaveAttribute('aria-busy', 'true');
  // A receipt, not a state: it leaves on its own.
  await expect(receipt).toBeHidden({ timeout: 4000 });
});

test('a list that is still on its way shows a placeholder, not an empty list', async ({ page }) => {
  await authenticate(page);
  await page.route('**/api/tokens', (route) =>
    route.request().method() === 'GET' ? slow(route, 1200) : route.continue(),
  );

  await page.getByLabel('account-menu').hover();
  await page.getByRole('button', { name: 'API Token' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('[aria-busy]')).toBeVisible();
  await expect(dialog.locator('[aria-busy]')).toHaveCount(0);
});

// Until the spec is read there is nothing to save: no unsaved dot, no Save or Reset, no stand-in
// that reads as an empty spec, and leaving does not ask to discard anything.
test('a spec still on its way is loading, not unsaved', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `E2E Spec Loading ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  const url = page.url();

  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/api/projects/*/files/*', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    await held;
    return route.continue().catch(() => {}); // the page that asked has been left by then
  });

  await page.goto(url);
  const loading = page.getByLabel('pane-skeleton');
  await expect(page.getByLabel('tab-edit')).toBeVisible();
  await expect(page.getByLabel('changed-edit')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^(Save|Reset)$/ })).toHaveCount(0);
  await expect(page.getByLabel('toggle-history')).toHaveCount(0);
  await expect(loading).toBeVisible();

  await page.getByLabel('tab-docs').click();
  await expect(loading).toBeVisible();
  await expect(page.getByText(msg('docsEmptyHint'))).toHaveCount(0);

  await page.getByLabel('tab-source').click();
  await expect(loading).toBeVisible();

  await page.getByLabel(msg('navHome')).click();
  await expect(page.getByText(msg('unsavedLeave'))).toHaveCount(0);
  await expect(page.getByLabel('New project', { exact: true })).toBeVisible();

  await page.unroute('**/api/projects/*/files/*');
  release();
  await page.goto(url);
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();
  await expect(page.getByLabel('changed-edit')).toHaveCount(0);
  await expect(loading).toHaveCount(0);
});
