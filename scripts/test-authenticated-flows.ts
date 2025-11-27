/**
 * Browser-based Testing Script for Authenticated Flows
 * Tests all user roles by logging in and navigating through the app
 *
 * Usage:
 *   npx tsx scripts/test-authenticated-flows.ts
 */

import { chromium, Browser, Page } from 'playwright';

interface TestUser {
  email: string;
  password: string;
  role: string;
  expectedRoutes: string[];
  testActions: (page: Page) => Promise<void>;
}

const TEST_USERS: TestUser[] = [
  {
    email: 'platform.admin@test.schoolhub',
    password: 'Test@2025!',
    role: 'platform_admin',
    expectedRoutes: ['/platform', '/platform/tenants'],
    testActions: async (page) => {
      console.log('  Testing platform admin flows...');
      // Test platform admin specific features
      await page.waitForTimeout(2000);
    }
  },
  {
    email: 'principal@test.schoolhub',
    password: 'Test@2025!',
    role: 'principal',
    expectedRoutes: ['/dashboard', '/students', '/staff', '/analytics'],
    testActions: async (page) => {
      console.log('  Testing principal flows...');
      // Navigate to students
      await page.click('text=Students').catch(() => {});
      await page.waitForTimeout(1000);
      // Navigate to staff
      await page.click('text=Staff').catch(() => {});
      await page.waitForTimeout(1000);
    }
  },
  {
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!',
    role: 'teacher',
    expectedRoutes: ['/dashboard', '/attendance', '/grades', '/timetable'],
    testActions: async (page) => {
      console.log('  Testing teacher flows...');
      // Test attendance marking
      await page.click('text=Attendance').catch(() => {});
      await page.waitForTimeout(1000);
      // Test grade entry
      await page.click('text=Grades').catch(() => {});
      await page.waitForTimeout(1000);
    }
  },
  {
    email: 'student@test.schoolhub',
    password: 'Test@2025!',
    role: 'student',
    expectedRoutes: ['/dashboard', '/grades', '/attendance', '/timetable'],
    testActions: async (page) => {
      console.log('  Testing student flows...');
      // View own grades
      await page.click('text=Grades').catch(() => {});
      await page.waitForTimeout(1000);
    }
  },
  {
    email: 'parent@test.schoolhub',
    password: 'Test@2025!',
    role: 'parent',
    expectedRoutes: ['/parent', '/parent/grades', '/parent/fees'],
    testActions: async (page) => {
      console.log('  Testing parent flows...');
      // View child grades
      await page.click('text=Grades').catch(() => {});
      await page.waitForTimeout(1000);
      // View fees
      await page.click('text=Fees').catch(() => {});
      await page.waitForTimeout(1000);
    }
  },
  {
    email: 'finance@test.schoolhub',
    password: 'Test@2025!',
    role: 'finance',
    expectedRoutes: ['/dashboard', '/finance', '/finance/invoices'],
    testActions: async (page) => {
      console.log('  Testing finance flows...');
      // Navigate to finance
      await page.click('text=Finance').catch(() => {});
      await page.waitForTimeout(1000);
    }
  }
];

async function testUserFlow(browser: Browser, user: TestUser): Promise<{ success: boolean; errors: string[] }> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors: string[] = [];

  try {
    console.log(`\n🧪 Testing ${user.role} (${user.email})...`);

    // Navigate to login
    await page.goto('https://bright-path-ten.vercel.app/auth');
    await page.waitForTimeout(2000);

    // Fill login form
    await page.fill('input[type="text"], input[type="email"]', user.email);
    await page.fill('input[type="password"]', user.password);
    await page.click('button:has-text("Sign in")');

    await page.waitForTimeout(3000);

    // Check for errors
    const errorMessages = await page.locator('[role="alert"], .error, .toast-error').allTextContents();
    if (errorMessages.length > 0 && !errorMessages.some(msg => msg.includes('Loading'))) {
      errors.push(`Login error: ${errorMessages.join(', ')}`);
    }

    // Check if we're logged in (look for dashboard or user menu)
    const currentUrl = page.url();
    console.log(`  Current URL: ${currentUrl}`);

    // Check console for errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('favicon') && !text.includes('sentry')) {
          errors.push(`Console error: ${text}`);
        }
      }
    });

    // Check for network errors
    page.on('response', response => {
      if (response.status() >= 400 && !response.url().includes('sentry')) {
        errors.push(`Network error ${response.status()}: ${response.url()}`);
      }
    });

    // Wait for page to load
    await page.waitForTimeout(2000);

    // Test navigation
    await user.testActions(page);

    // Check if we can access expected routes
    for (const route of user.expectedRoutes) {
      try {
        await page.goto(`https://bright-path-ten.vercel.app${route}`);
        await page.waitForTimeout(2000);

        // Check for 404 or access denied
        const pageContent = await page.textContent('body');
        if (pageContent?.includes('404') || pageContent?.includes('Not Found')) {
          errors.push(`Route ${route} returned 404`);
        }
        if (pageContent?.includes('Access Denied') || pageContent?.includes('Forbidden')) {
          errors.push(`Route ${route} is forbidden`);
        }
      } catch (err) {
        errors.push(`Failed to access ${route}: ${err}`);
      }
    }

    // Logout
    try {
      await page.click('[aria-label*="user"], [aria-label*="menu"], button:has-text("Sign out"), button:has-text("Logout")').catch(() => {});
      await page.waitForTimeout(1000);
      await page.click('text=Sign out, text=Logout').catch(() => {});
    } catch (err) {
      // Logout might not be accessible, that's okay
    }

    if (errors.length === 0) {
      console.log(`  ✅ ${user.role} flow completed successfully`);
    } else {
      console.log(`  ⚠️  ${user.role} flow completed with ${errors.length} issues`);
    }

    return { success: errors.length === 0, errors };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    errors.push(`Test failed: ${errorMessage}`);
    console.error(`  ❌ ${user.role} flow failed: ${errorMessage}`);
    return { success: false, errors };
  } finally {
    await context.close();
  }
}

async function main() {
  console.log('🚀 Starting authenticated flow testing...\n');

  const browser = await chromium.launch({ headless: false });

  const results = {
    success: [] as string[],
    failed: [] as { role: string; errors: string[] }[]
  };

  try {
    for (const user of TEST_USERS) {
      const result = await testUserFlow(browser, user);
      if (result.success) {
        results.success.push(user.role);
      } else {
        results.failed.push({ role: user.role, errors: result.errors });
      }
    }

    console.log('\n📊 Summary:');
    console.log(`✅ Successful: ${results.success.length} roles`);
    console.log(`❌ Failed: ${results.failed.length} roles`);

    if (results.success.length > 0) {
      console.log('\n✅ Successful roles:');
      results.success.forEach(role => console.log(`   - ${role}`));
    }

    if (results.failed.length > 0) {
      console.log('\n❌ Failed roles:');
      results.failed.forEach(({ role, errors }) => {
        console.log(`   - ${role}:`);
        errors.forEach(err => console.log(`     • ${err}`));
      });
    }

  } finally {
    await browser.close();
  }

  console.log('\n✨ Testing complete!');
}

if (require.main === module) {
  main().catch(console.error);
}

export { testUserFlow, TEST_USERS };

