import { expect, test, type Page } from '@playwright/test';

// The app runs in demo mode on a fresh database (see playwright.config.ts).
// Onboarding creates the leads that the later tests work with.
test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  // Opening a thread must not leave the machine during tests.
  await context.route('https://www.reddit.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>thread</p>' }),
  );
  page = await context.newPage();
});

test.afterAll(async () => {
  await page.context().close();
});

/**
 * Clicks a lead in the list and waits for its panel. Until then the previous lead's panel is
 * still on screen, and on a slow machine a click meant for the new lead lands on the old one.
 */
async function openLead(target: Page, filter: { hasText: string } | { hasNotText: string }) {
  const row = target.getByRole('list', { name: 'Leads' }).getByRole('link').filter(filter).first();
  const leadId = (await row.getAttribute('data-lead-id')) ?? '';
  await row.click();
  await expect(target.locator(`article[data-lead-id="${leadId}"]`)).toBeVisible();
  return leadId;
}

/** Opens the inbox and waits until its keyboard shortcuts are attached. */
async function openInbox() {
  await page.goto('/inbox');
  await expect(page.locator('html[data-inbox-shortcuts="on"]')).toBeAttached();
}

test('onboarding in demo mode ends in an inbox with leads', async () => {
  // Nothing forces setup: Home lists the steps and the next one starts it.
  await page.goto('/onboarding?step=2');
  await expect(page.getByText('Demo source', { exact: true })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Get started' })).toBeVisible();
  await page.getByRole('link', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'What did you build?' })).toBeVisible();

  await page.getByRole('button', { name: 'Read my site' }).click();
  await expect(page.getByRole('heading', { name: 'Check the profile' })).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Acme Invoices');
  await page.getByRole('button', { name: 'Save and continue' }).click();

  await expect(page.getByText('r/sidehustle_demo')).toBeVisible();
  await page.getByRole('button', { name: 'Save and continue' }).click();

  await page.getByRole('button', { name: 'Start the first scan' }).click();
  await expect(page.getByRole('button', { name: 'Open the inbox', exact: true })).toBeVisible({
    timeout: 60_000,
  });
  // The scan itself finds the suggested subreddit that does not exist.
  await expect(page.getByText(/r\/not_a_real_demo does not exist/)).toBeVisible();
  await page.getByRole('button', { name: 'Open the inbox', exact: true }).click();
  await expect(page).toHaveURL(/\/inbox/);
  await expect(page.getByRole('list', { name: 'Leads' }).getByRole('link')).not.toHaveCount(0);
});

test('the keyboard moves through the inbox', async () => {
  await openInbox();
  const rows = page.getByRole('list', { name: 'Leads' }).getByRole('link');
  const first = await rows.nth(0).getAttribute('data-lead-id');
  const second = await rows.nth(1).getAttribute('data-lead-id');
  await expect(rows.nth(0)).toHaveAttribute('aria-current', 'true');

  await page.keyboard.press('j');
  await expect(page).toHaveURL(new RegExp(`lead=${second ?? ''}`));
  await expect(rows.nth(1)).toHaveAttribute('aria-current', 'true');

  await page.keyboard.press('k');
  await expect(page).toHaveURL(new RegExp(`lead=${first ?? ''}`));

  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('copy and open copies the draft, opens the thread and marks the lead replied', async () => {
  await openInbox();
  const draft = await page.getByRole('textbox', { name: 'Reply draft' }).inputValue();
  expect(draft.length).toBeGreaterThan(50);
  const todoBefore = Number(
    await page
      .getByRole('link', { name: /^To do/ })
      .locator('span')
      .innerText(),
  );

  const popup = page.context().waitForEvent('page');
  await page.keyboard.press('c');
  const thread = await popup;
  await expect(thread).toHaveURL(/reddit\.com\/r\/.+\/comments\//);
  await thread.close();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(draft);

  const dialog = page.getByRole('dialog', { name: 'Did you post your reply?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Mark as replied' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: /^To do/ }).locator('span')).toHaveText(
    String(todoBefore - 1),
  );
});

test('copy and open stays disabled until a lead has a draft', async () => {
  await page.goto('/inbox');
  await page
    .getByRole('list', { name: 'Leads' })
    .getByRole('link')
    .filter({ hasNotText: 'Draft ready' })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Copy and open thread/ })).toBeDisabled();
  await expect(page.getByText('Write a draft first.')).toBeVisible();
});

test('a lead without a draft can still be marked replied', async () => {
  await page.goto('/inbox');
  const todo = page.getByRole('link', { name: /^To do/ }).locator('span');
  const todoBefore = Number(await todo.innerText());
  const leadId = await openLead(page, { hasNotText: 'Draft ready' });
  await page
    .locator('footer')
    .getByRole('button', { name: /Mark as replied/ })
    .click();

  const dialog = page.getByRole('dialog', { name: 'Did you post your reply?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Mark as replied' }).click();
  await expect(dialog).toBeHidden();
  await expect(todo).toHaveText(String(todoBefore - 1));
  await page.goto('/inbox?tab=replied');
  await expect(
    page.getByRole('list', { name: 'Leads' }).locator(`[data-lead-id="${leadId}"]`),
  ).toBeVisible();
});

test('copy and open works where the browser offers no clipboard access', async () => {
  // Over plain http on an address other than localhost, browsers hide navigator.clipboard.
  const insecure = await page.context().newPage();
  await insecure.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'clipboard', {
      configurable: true,
      get: () => undefined,
    });
  });
  await insecure.goto('/inbox');
  await openLead(insecure, { hasText: 'Draft ready' });
  const draft = await insecure.getByRole('textbox', { name: 'Reply draft' }).inputValue();
  expect(draft.length).toBeGreaterThan(50);

  const popup = insecure.context().waitForEvent('page');
  await insecure.getByRole('button', { name: /Copy and open thread/ }).click();
  const thread = await popup;
  await expect(thread).toHaveURL(/reddit\.com\/r\/.+\/comments\//);
  await thread.close();
  await expect(insecure.getByRole('dialog', { name: 'Did you post your reply?' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(draft);
  await insecure.close();
});

test('the evergreen tab checks the buyer phrases and shows the cost', async () => {
  await page.goto('/inbox?tab=evergreen');
  await expect(page.getByRole('heading', { name: 'Threads that rank on Google' })).toBeVisible();
  await page.getByRole('button', { name: 'Check now' }).click();
  await expect(page.getByText(/Found 13 threads for \$0\.024/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Polite way to chase an unpaid invoice?')).toBeVisible();
  await expect(page.getByText('Archived, replies closed').first()).toBeVisible();
});

test('a saved API key is only ever shown as a mask', async () => {
  // Assembled at runtime so the source contains nothing key-shaped.
  const key = ['sk', 'proj', 'e2eOnlyNotARealKey000000wxyz'].join('-');
  await page.goto('/settings');
  await page.getByLabel('OpenAI API key').fill(key);
  await page
    .locator('[data-secret="openai_api_key"]')
    .getByRole('button', { name: 'Save' })
    .click();
  await expect(page.getByTestId('openai_api_key-mask')).toHaveText('sk-…wxyz');

  await page.reload();
  await expect(page.getByTestId('openai_api_key-mask')).toHaveText('sk-…wxyz');
  expect(await page.content()).not.toContain(key);
  const exported = await page.request.get('/api/export');
  expect(await exported.text()).not.toContain(key);
});

test('the Autopilot card links to the hosted plan', async () => {
  // Short screens leave no room for the card, so give the sidebar a common laptop height.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');
  const card = page.getByRole('region', { name: 'Want this on autopilot?' });
  await expect(card).toBeVisible();
  const link = card.getByRole('link', { name: /Try Autopilot free/ });
  await expect(link).toHaveAttribute(
    'href',
    /^https:\/\/www\.octosift\.com\/pricing\?utm_source=github&/,
  );
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', /noreferrer/);
});
