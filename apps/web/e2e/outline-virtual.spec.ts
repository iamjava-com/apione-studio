import { test, expect } from '@playwright/test';
import { authenticate } from './helpers';

/** A spec with `tags` × `paths` paths, each with a GET and a POST. The very last operation is
 *  summarised `Find me at the bottom`. */
function bigSpec(tags: number, paths: number): string {
  const out = ['openapi: 3.1.0', 'info:', '  title: Big', '  version: "1"', 'paths:'];
  for (let t = 0; t < tags; t++)
    for (let i = 0; i < paths; i++) {
      out.push(`  /svc${t}/items${i}:`);
      for (const m of ['get', 'post']) {
        const last = t === tags - 1 && i === paths - 1 && m === 'post';
        out.push(
          `    ${m}:`,
          `      tags: [svc${t}]`,
          `      summary: ${last ? 'Find me at the bottom' : `${m} svc${t} ${i}`}`,
        );
        out.push('      responses:', '        "200":', '          description: ok');
      }
    }
  return out.join('\n') + '\n';
}

// The outline mounts only the rows on screen, so a large spec opens and drags like a small one.
// Rows off screen are not in the DOM, so anything that jumps to one has to scroll it into view.
test('a large outline mounts only what is on screen, and a jump scrolls to the row', async ({ page }) => {
  await authenticate(page);
  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  const res = await page.request.post('/api/projects/import', {
    headers: { Authorization: `Bearer ${tok}` },
    data: { name: `Big outline ${Date.now()}`, content: bigSpec(20, 15) },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const { id } = await res.json();
  await page.goto(`/p/${id}`);

  const rows = page.locator('[aria-label^="open-op-"]');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeLessThan(150); // of 600

  await page.keyboard.press('Control+k');
  await page.getByLabel('command-palette-input').fill('Find me at the bottom');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('open-op-post-/svc19/items14', { exact: true })).toBeInViewport();
  await expect(page.getByLabel('op-path')).toHaveValue('/svc19/items14');
});
