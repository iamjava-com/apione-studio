import { test, expect } from '@playwright/test';
import { authenticate, createProject, msg, reopenAsNewMember } from './helpers';

// Two independently generated versions — same endpoints, every one written differently (a YApi
// migration next to a Swagger 2 import) — are the worst case for a line diff, and a large one used
// to freeze the tab. The diff runs in a worker: this checks the wiring, not the speed.
test('history diffs two differently written versions off the main thread', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Big diff ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  const projectId = new URL(page.url()).pathname.split('/')[2];

  const spec = (alt: boolean) => {
    const op = (i: number) =>
      alt
        ? `    get:\n      tags:\n        - items\n      summary: Item ${i}\n      operationId: op${i}\n      parameters:\n        - name: Authorization\n          in: header\n          schema:\n            type: string\n      responses:\n        '200':\n          description: successful operation\n          content:\n            '*/*':\n              schema:\n                type: object\n                properties:\n                  id:\n                    type: integer\n                  name:\n                    type: string\n`
        : `    get:\n      operationId: op${i}\n      summary: Item ${i}\n      responses:\n        '200':\n          description: ok\n          content:\n            application/json:\n              schema:\n                type: object\n                properties:\n                  id:\n                    type: integer\n                  name:\n                    type: string\n      security:\n        - be: []\n`;
    const paths = [...Array(200).keys()].map((i) => `  /r${i}:\n${op(i)}`).join('');
    return `openapi: 3.1.0\ninfo:\n  title: Big\n  version: 1.0.0\npaths:\n${paths}`;
  };
  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  const headers = { Authorization: `Bearer ${tok}` };
  const url = `/api/projects/${projectId}/files/openapi.yaml`;
  for (const [v, content] of [
    [1, spec(false)],
    [2, spec(true)],
  ] as const) {
    const res = await page.request.put(url, { headers, data: { content, baseVersion: v } });
    expect(res.ok()).toBeTruthy();
  }
  await page.reload();
  await expect(page.getByLabel('Title')).toHaveValue('Big');

  // History defaults to head vs the version before it: v3 vs v2.
  await page.getByLabel('tool-history').click();
  await expect(page.getByLabel('compare-pair')).toBeVisible();
  await page.getByRole('tab', { name: 'YAML', exact: true }).click();
  await expect(page.getByText('/r0:').first()).toBeVisible();
  await expect(page.getByText('successful operation').first()).toBeVisible();
});

// oasdiff sees one file at a time, so a root that $refs another file gets no semantic diff: History
// opens on the text diff, and the summary says why instead of showing "no breaking changes".
test('history on a multi-file spec opens on the text diff, and the summary says why', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Multi-file ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  const projectId = new URL(page.url()).pathname.split('/')[2];

  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  const headers = { Authorization: `Bearer ${tok}` };
  const schema = await page.request.put(`/api/projects/${projectId}/files/${encodeURIComponent('schemas/User.yaml')}`, {
    headers,
    data: { content: 'type: object\n', baseVersion: 0 },
  });
  expect(schema.ok(), await schema.text()).toBeTruthy();
  const root = (path: string) =>
    `openapi: 3.1.0\ninfo:\n  title: Multi\n  version: 1.0.0\npaths:\n  ${path}:\n    get:\n      responses:\n        '200':\n          description: ok\n          content:\n            application/json:\n              schema:\n                $ref: ./schemas/User.yaml\n`;
  for (const [v, content] of [
    [1, root('/users')],
    [2, root('/people')],
  ] as const) {
    const res = await page.request.put(`/api/projects/${projectId}/files/openapi.yaml`, {
      headers,
      data: { content, baseVersion: v },
    });
    expect(res.ok(), await res.text()).toBeTruthy();
  }
  await page.reload();
  await expect(page.getByLabel('Title')).toHaveValue('Multi');

  await page.getByLabel('tool-history').click();
  await expect(page.getByRole('tab', { name: 'YAML', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('/people:').first()).toBeVisible();
  await page.getByRole('tab', { name: msg('historySummary') }).click();
  await expect(page.getByText(msg('diffMultiFile'))).toBeVisible();
  await expect(page.getByText(msg('breakingNone'))).toBeHidden();
});

test('a failed change analysis opens on the text diff, and the summary says so', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Diff fails ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  await page.getByLabel('Title').fill('Second Draft');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 2 }))).toBeVisible();

  await page.route('**/changelog?*', (route) => route.fulfill({ status: 500, body: '{"error":"internal"}' }));
  await page.getByLabel('tool-history').click();
  await expect(page.getByText('Second Draft').first()).toBeVisible();
  await page.getByRole('tab', { name: msg('historySummary') }).click();
  await expect(page.getByText(msg('diffSemanticFailed'))).toBeVisible();
});

test('a viewer reads history, text diff included, but cannot restore', async ({ page }) => {
  await authenticate(page);
  const name = `Viewer history ${Date.now()}`;
  await createProject(page, name);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  await page.getByLabel('Title').fill('Second Draft');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 2 }))).toBeVisible();

  await reopenAsNewMember(page, name, 'viewer');
  // Opens on the head against the version before it.
  await page.getByLabel('tool-history').click();
  await page.getByRole('tab', { name: 'YAML', exact: true }).click();
  await expect(page.getByText('Second Draft').first()).toBeVisible();

  // An older version is where an editor gets Restore.
  await page.getByRole('button', { name: /^v1 / }).click();
  await expect(page.getByLabel('compare-pair')).toBeVisible();
  await expect(page.getByRole('button', { name: msg('restoreTo', { v: 1 }) })).toHaveCount(0);
});

// A click compares a version with the one before it; ⌘/Ctrl-click adds a second, and whichever
// order they were picked in, the older one is the base.
test('⌘/Ctrl-click picks a second version to compare against', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `Pick two ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  for (const [v, title] of [
    [2, 'Second Draft'],
    [3, 'Third Draft'],
  ] as const) {
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText(msg('saved', { version: v }))).toBeVisible();
  }

  await page.getByLabel('tool-history').click();
  const pair = page.getByLabel('compare-pair');
  const row = (v: number) => page.getByRole('button', { name: new RegExp(`^v${v} `) });
  const add = { modifiers: ['ControlOrMeta' as const] };
  await expect(pair).toHaveText('v2 → v3');

  await row(1).click(add);
  await expect(pair).toHaveText('v1 → v3');
  await expect(row(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(row(2)).toHaveAttribute('aria-pressed', 'false');
  // Restore takes one version; with two picked there is no telling which.
  await expect(page.getByRole('button', { name: msg('restoreTo', { v: 1 }) })).toHaveCount(0);
  await page.getByRole('tab', { name: 'YAML', exact: true }).click();
  await expect(page.getByText('Third Draft').first()).toBeVisible();

  // ⌘-clicking a picked version drops it; a third pick replaces the second.
  await row(3).click(add);
  await expect(pair).toHaveText('v1');
  await expect(page.getByText(msg('diffNoBase'))).toBeVisible();
  await row(3).click(add);
  await row(2).click(add);
  await expect(pair).toHaveText('v1 → v2');

  // A plain click starts over.
  await row(3).click();
  await expect(pair).toHaveText('v2 → v3');
  await row(2).click();
  await expect(pair).toHaveText('v1 → v2');
  await expect(page.getByRole('button', { name: msg('restoreTo', { v: 2 }) })).toBeVisible();
});

test('the split between the version list and the comparison survives a reload', async ({ page }) => {
  await authenticate(page);
  await createProject(page, `History split ${Date.now()}`);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(msg('saved', { version: 1 }))).toBeVisible();
  await page.getByLabel('tool-history').click();

  const list = page.locator('[data-panel]#history-versions');
  const height = async () => (await list.boundingBox())!.height;
  const before = await height();
  const sep = (await page.locator('[data-panel]#tool [data-separator]').boundingBox())!;
  await page.mouse.move(sep.x + sep.width / 2, sep.y + sep.height / 2);
  await page.mouse.down();
  await page.mouse.move(sep.x + sep.width / 2, sep.y + sep.height / 2 + 120, { steps: 8 });
  await page.mouse.up();
  const dragged = await height();
  expect(dragged).toBeGreaterThan(before + 100);

  await page.reload();
  await page.getByLabel('tool-history').click();
  await expect.poll(height).toBeCloseTo(dragged, 0);
});
