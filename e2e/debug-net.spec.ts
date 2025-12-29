import { test, expect } from '@playwright/test';

test('debug connectivity', async ({ page }) => {
  console.log('Testing connectivity to Supabase...');
  
  const urls = [
    'http://localhost:54321',
    'http://127.0.0.1:54321'
  ];

  let connected = false;
  let lastError: string | null = null;

  for (const url of urls) {
    try {
      const healthUrl = `${url}/auth/v1/health`;
      console.log(`Fetching ${healthUrl}...`);
      
      const result = await page.evaluate(async (u) => {
        try {
          const res = await fetch(u);
          return { status: res.status, ok: res.ok, url: u };
        } catch (e) {
          return { error: e.toString(), url: u };
        }
      }, healthUrl);
      
      console.log(`Result for ${url}:`, result);
      
      // Strict check - must have valid response
      if (result.error) {
        lastError = `Failed to connect to ${url}: ${result.error}`;
        continue;
      }
      
      // Strict check - status must be 200 or 404 (404 means Supabase is running but endpoint doesn't exist)
      if (result.status === 200 || result.status === 404) {
        connected = true;
        console.log(`SUCCESS: Connected to ${url} (status: ${result.status})`);
        break;
      } else {
        lastError = `Unexpected status ${result.status} from ${url}`;
      }
    } catch (e) {
      lastError = `Test error for ${url}: ${e}`;
      console.log(lastError);
    }
  }
  
  // Strict check - must connect to at least one URL
  if (!connected) {
    throw new Error(`Failed to connect to Supabase. Last error: ${lastError}`);
  }
  
  expect(connected).toBe(true);
});

