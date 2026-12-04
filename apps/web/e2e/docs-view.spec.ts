import { test, expect, type Page } from '@playwright/test';
import { authenticate, msg, openOp } from './helpers';

const SPEC = `openapi: 3.1.0
info:
  title: Shop
  version: 2.1.0
  contact: { name: Shop team, email: shop@example.com }
  license: { name: MIT }
  description: |
    Orders and **the people** who place them.

    - one
    - two

    <img src=x onerror="window.__xss = 1"> See [the site](https://example.com).

    <form action="https://evil.example/"><input name="password" placeholder="Password"><button>Sign in</button></form>

    <a href="https://example.com/" id="clobber" style="position:fixed;inset:0">Overlay</a>

    - [x] shipped

    <details><summary>More</summary>Folded</details>
servers:
  - url: /v1
security:
  - token: []
paths:
  /users/{id}:
    parameters:
      - name: id
        in: path
        required: true
        schema: { type: string, format: uuid }
    get:
      summary: Get a user
      parameters:
        - name: expand
          in: query
          description: Related records to include.
          schema: { type: string, enum: [orders, none] }
      responses:
        '200':
          description: The user
          content:
            application/json:
              schema: { $ref: '#/components/schemas/User' }
        '404':
          description: No such user
    put:
      summary: Replace a user
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/User' }
      responses:
        '200':
          description: Replaced
          headers:
            X-Rate-Limit:
              description: Calls left this hour
              schema: { type: integer }
components:
  securitySchemes:
    token:
      type: http
      scheme: bearer
  schemas:
    User:
      $schema: http://json-schema.org/draft-04/schema#
      type: object
      required: [name]
      properties:
        name: { type: string, description: Display name }
        manager: { $ref: '#/components/schemas/User' }
        tier:
          oneOf:
            - { type: string }
            - { type: integer }
          discriminator: { propertyName: kind }
        flags:
          not: { type: string }
`;

async function openShop(page: Page) {
  await authenticate(page);
  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  const res = await page.request.post('/api/projects/import', {
    headers: { Authorization: `Bearer ${tok}` },
    data: { name: `Docs ${Date.now()}`, content: SPEC },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  await page.goto(`/p/${(await res.json()).id}?tab=docs`);
}

// The Docs tab is drawn from the document: parameters from both levels, responses, and schemas
// that link to their definition and unfold on request, a recursive one included.
test('an operation reads as parameters, responses and linked schemas', async ({ page }) => {
  await openShop(page);
  await expect(page.getByRole('heading', { name: /Shop/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'shop@example.com' })).toHaveAttribute('href', 'mailto:shop@example.com');
  await expect(page.getByText('MIT', { exact: true })).toBeVisible();

  await openOp(page, 'get', '/users/{id}');
  await expect(page.getByText('Related records to include.')).toBeVisible();
  await expect(page.getByText('string · uuid')).toBeVisible(); // the path-level parameter
  await expect(page.getByText('enum: orders | none')).toBeVisible();
  await expect(page.getByText('No such user')).toBeVisible();

  // User → unfold → its own manager is a User again, which unfolds no further.
  await page.getByLabel('expand-User').click();
  await expect(page.getByText('Display name')).toBeVisible();
  await expect(page.getByLabel('expand-User')).toHaveCount(1);
  await expect(page.getByText(msg('docs_oneOf'))).toBeVisible();
  await expect(page.getByText('discriminator: kind')).toBeVisible();
  // `not` is not drawn, so that property shows as written rather than half drawn.
  await expect(page.getByText('not:')).toBeVisible();

  // The schema name is a link to the schema itself.
  await page.getByRole('button', { name: 'User', exact: true }).first().click();
  await expect(page).toHaveURL(/sel=schema:User/);
  await expect(page.getByText('Display name')).toBeVisible();
});

// Descriptions are Markdown. HTML outside GitHub's allowlist is cleaned out, and links open
// outside the app.
test('descriptions render as Markdown, and what they hold cannot run', async ({ page }) => {
  await openShop(page);
  await expect(page.locator('.markdown strong', { hasText: 'the people' })).toBeVisible();
  await expect(page.locator('.markdown li')).toHaveCount(3);
  const link = page.getByRole('link', { name: 'the site' });
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(page.locator('.markdown img')).not.toHaveAttribute('onerror', /.*/);
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();

  // No form to type a password into, no styling to lay a link over the page, no id to clobber.
  await expect(page.locator('.markdown :is(form, button, [style], [id], [name])')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Overlay' })).toBeVisible();
  // An input survives only as a task list's disabled checkbox.
  await expect(page.locator('.markdown input:not([type="checkbox"][disabled])')).toHaveCount(0);
  await expect(page.locator('.markdown input[checked]')).toHaveCount(1);
  await expect(page.locator('.markdown details summary', { hasText: 'More' })).toBeVisible();
});

// How to call it is part of reading it: who may, whether a body is required, which response
// headers come back. A schema names the endpoints that use it.
test('auth, a required body, response headers and who uses a schema', async ({ page }) => {
  await openShop(page);
  await openOp(page, 'get', '/users/{id}');
  await expect(page.getByText(msg('docsSecurity')).first()).toBeVisible();
  await expect(page.getByText('Bearer', { exact: true })).toBeVisible();

  await openOp(page, 'put', '/users/{id}');
  await expect(page.getByText(msg('docsNoAuth'), { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: msg('docsRequestBody') })).toContainText(msg('fRequired'));
  await expect(page.getByText('X-Rate-Limit')).toBeVisible();
  await expect(page.getByText('Calls left this hour')).toBeVisible();

  // `$schema` only annotates: User is still drawn, not shown as YAML.
  await page.getByLabel('open-schema-User', { exact: true }).click();
  await expect(page.getByText('Display name')).toBeVisible();
  await expect(page.getByText('$schema')).toHaveCount(0);
  const usedBy = page.getByRole('heading', { name: msg('docsReferencedBy') }).locator('xpath=../..');
  await expect(usedBy.getByRole('button', { name: /Get a user/ })).toBeVisible();
  await usedBy.getByRole('button', { name: /Replace a user/ }).click();
  await expect(page).toHaveURL(/sel=op:put:/);
});

// Anyone reading an operation can send it to its mock from the docs. The panel opens on request,
// stays open across operations, and closes again.
test('the docs carry a request panel against the mock', async ({ page }) => {
  await openShop(page);
  await openOp(page, 'get', '/users/{id}');
  await expect(page.getByLabel('mock-urls')).toHaveCount(0);
  await page.getByRole('button', { name: msg('docsTry') }).click();
  await expect(page.getByLabel('mock-urls')).toContainText('/v1/users/{id}');
  await openOp(page, 'put', '/users/{id}');
  await expect(page.getByLabel('mock-urls')).toContainText('/v1/users/{id}');
  await page.getByLabel('close-try').click();
  await expect(page.getByLabel('mock-urls')).toHaveCount(0);
});

// A mock script sees every request header, so the session token rides along only where its console
// output is wanted — the Mock tab — and never as Authorization, which is the mocked request's own.
test('only the Mock tab sends the session token, and not as Authorization', async ({ page }) => {
  await openShop(page);
  const tok = await page.evaluate(() => localStorage.getItem('apione-token'));
  await openOp(page, 'get', '/users/{id}');
  const run = async () => {
    const sent = page.waitForRequest((r) => new URL(r.url()).pathname.startsWith('/mock/'));
    await page.getByRole('button', { name: msg('mockRun') }).click();
    return (await sent).headers();
  };

  await page.getByRole('button', { name: msg('docsTry') }).click();
  const fromDocs = await run();
  expect(fromDocs['x-apione-mock-debug']).toBeUndefined();
  expect(fromDocs.authorization).toBeUndefined();

  await page.getByLabel('tab-mock').click();
  const fromMock = await run();
  expect(fromMock['x-apione-mock-debug']).toBe(tok);
  expect(fromMock.authorization).toBeUndefined();
});
