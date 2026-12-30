import { chromium } from '@playwright/test';

const baseUrl = process.env.PORTAL_PREVIEW_URL || 'http://127.0.0.1:4173';
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  const page = await browser.newPage();
  page.setDefaultTimeout(60_000);
  page.setDefaultNavigationTimeout(60_000);
  const pageErrors = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Already have an account/i }).waitFor();
  await page.getByRole('button', { name: /Already have an account/i }).click();
  await page.waitForURL('**/auth');
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();

  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Set up my school/i }).click();
  // Self-service sign-up is closed (OWNER-IDENTITY-001): its URL only
  // redirects to sign-in.
  await page.waitForURL('**/auth');
  await page.getByRole('heading', { name: 'Welcome back' }).waitFor();

  if (pageErrors.length > 0) {
    throw new Error(`portal preview raised page errors: ${pageErrors.join(' | ')}`);
  }

  console.log('PASS: portal launcher loads and enters auth/signup routes');
} finally {
  await browser.close();
}
