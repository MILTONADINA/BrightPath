# E2E Testing Guide

## Overview

E2E tests use Playwright to verify complete user flows in a real browser environment.

---

## Setup

### Install Browsers

```bash
npx playwright install
```

### Environment

Create `.env.test` with test credentials:

```
VITE_SUPABASE_URL=https://test.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=test_key
TEST_ADMIN_EMAIL=admin@test.com
TEST_ADMIN_PASSWORD=testpass123
```

---

## Running Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run with UI (debugging)
npm run test:e2e:ui

# Run specific file
npx playwright test e2e/auth/login.spec.ts

# Run specific test
npx playwright test -g "should login successfully"

# Run in headed mode
npx playwright test --headed

# Debug mode
npx playwright test --debug
```

---

## Test Structure

```
e2e/
├── auth/                 # Authentication tests
│   ├── login.spec.ts
│   └── signup.spec.ts
├── students/             # Student management
│   ├── create.spec.ts
│   └── list.spec.ts
├── finance/              # Financial flows
│   ├── invoice.spec.ts
│   └── payment.spec.ts
├── fixtures/             # Shared fixtures
│   └── auth.fixture.ts
└── utils/                # Helpers
    └── helpers.ts
```

---

## Writing Tests

### Basic Test

```typescript
import { test, expect } from '@playwright/test';

test('should display dashboard', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});
```

### With Authentication

```typescript
import { test } from '../fixtures/auth.fixture';

test('admin can view students', async ({ adminPage }) => {
  await adminPage.goto('/students');
  await expect(adminPage.getByRole('table')).toBeVisible();
});
```

---

## Debugging

### Visual Debugging

```bash
# Opens browser with step-by-step control
npx playwright test --debug
```

### Trace Viewer

```bash
# Enable tracing
npx playwright test --trace on

# View trace
npx playwright show-trace trace.zip
```

### Screenshots

```typescript
// Take screenshot on failure (automatic)
// Or manually:
await page.screenshot({ path: 'debug.png' });
```

---

## Best Practices

1. **Use role selectors**: `getByRole('button', { name: 'Submit' })`
2. **Wait for elements**: Use `expect()` assertions
3. **Isolate tests**: Each test should be independent
4. **Clean up**: Reset state after tests
5. **Retry flaky tests**: Configure retries in CI

---

## CI Configuration

Tests run in CI with:
- Headless Chrome
- Retry on failure (2 attempts)
- Parallel execution (4 workers)

See `.github/workflows/e2e.yml`
