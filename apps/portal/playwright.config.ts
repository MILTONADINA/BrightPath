import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  retries: 1,
  workers: 1,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm dev',
    port: 8080,
    timeout: 60000,
    reuseExistingServer: !process.env.CI,
    env: {
      // Default to the real prod Supabase project so authenticated specs
      // (auth.fixture.ts) can sign in against the live auth API. The
      // publishable key is client-safe by Supabase's design — `sb_publishable_`
      // prefix is the explicit "OK to ship in client bundle" marker.
      // Override via env vars to point at a sandbox project.
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'https://goyccjlekcczyyjipcqx.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0',
      VITE_SUPABASE_PROJECT_ID: process.env.VITE_SUPABASE_PROJECT_ID || 'goyccjlekcczyyjipcqx',
      VITE_ENV: 'test',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
