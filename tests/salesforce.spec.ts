import { test, expect } from '@playwright/test';
import { execSync } from 'child_process';

// Org alias or username to open. Locally this falls back to your default org;
// in CI the pipeline logs in with the alias "target-org".
const TARGET_ORG = process.env.SF_TARGET_ORG || '';

/**
 * Uses the Salesforce CLI to get a one-time login (frontdoor) URL for the org.
 * Runs: sf org open --url-only --json [-o <alias>]
 * (--url-only = only return the URL, don't open a browser)
 */
function getOrgLoginUrl(): string {
  const result = runSf('org open --url-only --path lightning/page/home');
  if (!result.result?.url) {
    throw new Error(`Could not get org URL from sf: ${JSON.stringify(result)}`);
  }
  return result.result.url;
}

/**
 * Deletes one record from the org.
 * Runs: sf data delete record -s <object> -i <id> --json [-o <alias>]
 */
function deleteRecord(sobject: string, recordId: string): void {
  runSf(`data delete record -s ${sobject} -i ${recordId}`);
  console.log(`Deleted ${sobject} ${recordId}`);
}

/** Runs an sf command against TARGET_ORG and returns its parsed JSON output. */
function runSf(command: string): any {
  const orgFlag = TARGET_ORG ? ` -o ${TARGET_ORG}` : '';
  const fullCommand = `sf ${command} --json${orgFlag}`;
  let rawOutput: string;
  try {
    rawOutput = execSync(fullCommand, {
      encoding: 'utf-8',
      // Playwright sets FORCE_COLOR, which makes the CLI add color codes to its JSON.
      // Turn colors off so the output is plain JSON.
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    });
  } catch (error: any) {
    // sf exits with a non-zero code on failure but still prints JSON to stdout
    rawOutput = error.stdout || '';
    if (!rawOutput.trim()) {
      throw new Error(`"${fullCommand}" failed without JSON output:\n${error.stderr || error.message}`);
    }
  }
  // Safety net: strip any ANSI color codes that still get through.
  const output = rawOutput.replace(/\u001b\[[0-9;]*m/g, '');
  let result: any;
  try {
    result = JSON.parse(output);
  } catch {
    throw new Error(`"${fullCommand}" did not return JSON:\n${output}`);
  }
  if (result.status !== 0) {
    throw new Error(`${fullCommand} failed: ${result.message || output}`);
  }
  return result;
}

// Id of the Account created by the test, so it can be deleted afterwards
let accountId: string | undefined;

// Clean up the test data even if the test fails after creating the record
test.afterEach(async () => {
  if (accountId) {
    deleteRecord('Account', accountId);
    accountId = undefined;
  }
});

// Salesforce Lightning is slow to load; the default 30s test timeout is too short.
test.slow();

// After login Salesforce redirects to the Lightning domain
// (*.lightning.force.com), first to /one/one.app and then to /lightning/...
const LIGHTNING_URL = /\.lightning\.force\.com\/(one\/one\.app|lightning\/)/;

test('open Salesforce org', async ({ page }) => {
  // WebKit sometimes loses the session during Salesforce's redirects and lands
  // on the login page. If that happens, try again once with a fresh login URL.
  const MAX_ATTEMPTS = 2;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Each login URL works only once, so get a new one for every attempt.
    const loginUrl = getOrgLoginUrl();

    // Don't wait for the full "load" event: Salesforce keeps loading resources
    // for a long time, so only wait until the HTML has been parsed.
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });

    try {
      await page.waitForURL(LIGHTNING_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 40_000,
      });
      break;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      console.log(`Login attempt ${attempt} ended on ${page.url()}; retrying`);
    }
  }

  await expect(page).toHaveURL(LIGHTNING_URL);
  await page.getByRole('button', { name: 'App Launcher' }).click();
  await page.getByRole('combobox', { name: 'Search apps and items...' }).fill('Sales');

  await page.getByRole('option', { name: 'Sales', exact: true }).click();
  await page.getByRole('link', { name: 'Accounts' }).click();
  // Wait for the Accounts list to open before looking for its "New" button
  await page.waitForURL('**/lightning/o/Account/**');
  // exact: true, otherwise "New" also matches "...(opens in new tab)" links
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('textbox', { name: 'Account Name' }).click();
  await page.getByRole('textbox', { name: 'Account Name' }).fill('Test Account Name 33');
  await page.getByRole('button', { name: 'Save', exact: true }).click();;

  await page.waitForURL('**/view');

  // Get record Id from URL 
  let url = new URL(page.url());
  let path_split = url.pathname.split('/');
  console.log(path_split);
// Assert URL
    expect (path_split[3]).toBe('Account');
    expect (path_split[5]).toBe('view');
    accountId = path_split[4];
    console.log('AccountId:' + accountId);
    
})

test('blank Account Name', async ({ page }) => {
  // WebKit sometimes loses the session during Salesforce's redirects and lands
  // on the login page. If that happens, try again once with a fresh login URL.
  const MAX_ATTEMPTS = 2;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Each login URL works only once, so get a new one for every attempt.
    const loginUrl = getOrgLoginUrl();

    // Don't wait for the full "load" event: Salesforce keeps loading resources
    // for a long time, so only wait until the HTML has been parsed.
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });

    try {
      await page.waitForURL(LIGHTNING_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 40_000,
      });
      break;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      console.log(`Login attempt ${attempt} ended on ${page.url()}; retrying`);
    }
  }

  await expect(page).toHaveURL(LIGHTNING_URL);
  await page.getByRole('button', { name: 'App Launcher' }).click();
  await page.getByRole('combobox', { name: 'Search apps and items...' }).fill('Sales');
  await page.getByRole('option', { name: 'Sales Console' }).click();
  await page.getByRole('button', { name: 'Create' }).click();

  await expect(page.getByText('Complete this field.').first()).toBeVisible();
})

test('invalid Data', async ({ page }) => {
  // WebKit sometimes loses the session during Salesforce's redirects and lands
  // on the login page. If that happens, try again once with a fresh login URL.
  const MAX_ATTEMPTS = 2;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Each login URL works only once, so get a new one for every attempt.
    const loginUrl = getOrgLoginUrl();

    // Don't wait for the full "load" event: Salesforce keeps loading resources
    // for a long time, so only wait until the HTML has been parsed.
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });

    try {
      await page.waitForURL(LIGHTNING_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 40_000,
      });
      break;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      console.log(`Login attempt ${attempt} ended on ${page.url()}; retrying`);
    }
  }

  await expect(page).toHaveURL(LIGHTNING_URL);

  await page.getByRole('textbox', { name: 'Name' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Test Account');
  await page.getByRole('textbox', { name: 'Website' }).click();
  await page.getByRole('textbox', { name: 'Website' }).fill('test');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('You have entered an invalid format.').first()).toBeVisible();

})


test('full Data', async ({ page }) => {
  // WebKit sometimes loses the session during Salesforce's redirects and lands
  // on the login page. If that happens, try again once with a fresh login URL.
  const MAX_ATTEMPTS = 2;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    // Each login URL works only once, so get a new one for every attempt.
    const loginUrl = getOrgLoginUrl();

    // Don't wait for the full "load" event: Salesforce keeps loading resources
    // for a long time, so only wait until the HTML has been parsed.
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });

    try {
      await page.waitForURL(LIGHTNING_URL, {
        waitUntil: 'domcontentloaded',
        timeout: 40_000,
      });
      break;
    } catch (error) {
      if (attempt === MAX_ATTEMPTS) throw error;
      console.log(`Login attempt ${attempt} ended on ${page.url()}; retrying`);
    }
  }

  await expect(page).toHaveURL(LIGHTNING_URL);

  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Complete this field.').first()).toBeVisible();

  await page.getByRole('textbox', { name: 'Name' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Test Account New');
  await page.getByRole('textbox', { name: 'Website' }).click();
  await page.getByRole('textbox', { name: 'Website' }).fill('test');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('You have entered an invalid format.').first()).toBeVisible();

  await page.getByRole('textbox', { name: 'Website' }).fill('https://www.google.com');
  // Leave the field so Salesforce re-validates it, and wait for the error to go
  // away. Otherwise the error disappears mid-click, the button moves, and the
  // click misses.
  await page.getByRole('textbox', { name: 'Website' }).press('Tab');
  await expect(page.getByText('You have entered an invalid format.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Create' }).click();
  
  await expect(page.getByText('Success', { exact: true })).toBeVisible();
  
})

