# Testing Guide

This project includes comprehensive testing setup with unit tests, integration tests, and end-to-end tests.

## Testing Stack

- **Vitest** - Fast unit test framework
- **React Testing Library** - Component testing
- **Playwright** - End-to-end testing

## Running Tests

### Unit & Integration Tests

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run tests in UI mode
npm run test:ui
```

### End-to-End Tests

```bash
# Install Playwright browsers (first time only)
npx playwright install

# Run E2E tests
npm run test:e2e

# Run E2E tests in UI mode
npm run test:e2e:ui

# Run E2E tests for specific browser
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

## Test Structure

```
src/tests/
├── setup.ts                 # Test setup and mocks
├── utils/
│   └── test-utils.tsx       # Custom render with providers
├── components/              # Component tests
│   └── *.test.tsx
├── hooks/                   # Hook tests
│   └── *.test.ts
└── lib/                     # Utility tests
    └── *.test.ts

e2e/
├── auth.spec.ts            # Authentication flows
├── navigation.spec.ts      # Navigation tests
└── dashboard.spec.ts       # Dashboard tests
```

## Writing Tests

### Component Tests

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '../utils/test-utils';
import { MyComponent } from '@/components/MyComponent';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent title="Test" />);
    expect(screen.getByText('Test')).toBeInTheDocument();
  });
});
```

### Hook Tests

```typescript
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useMyHook } from '@/hooks/useMyHook';

describe('useMyHook', () => {
  it('returns expected value', async () => {
    const { result } = renderHook(() => useMyHook());
    await waitFor(() => {
      expect(result.current).toBeDefined();
    });
  });
});
```

### E2E Tests

```typescript
import { test, expect } from '@playwright/test';

test('user can login', async ({ page }) => {
  await page.goto('/auth');
  await page.fill('[name="email"]', 'user@example.com');
  await page.fill('[name="password"]', 'password123');
  await page.click('button[type="submit"]');
  
  await expect(page).toHaveURL('/dashboard');
});
```

## Best Practices

1. **Test Behavior, Not Implementation**
   - Focus on what the user sees and interacts with
   - Avoid testing internal state or implementation details

2. **Keep Tests Isolated**
   - Each test should be independent
   - Clean up after each test
   - Don't rely on test execution order

3. **Use Descriptive Test Names**
   - Test names should describe what is being tested
   - Use "should" or "it" style naming

4. **Mock External Dependencies**
   - Mock API calls and external services
   - Use test data factories for consistent test data

5. **Test Edge Cases**
   - Test both success and error scenarios
   - Test boundary conditions
   - Test loading and empty states

## Coverage Goals

- **Statements**: 80%+
- **Branches**: 75%+
- **Functions**: 80%+
- **Lines**: 80%+

## Continuous Integration

Tests run automatically on:
- Every pull request
- Every commit to main branch
- Pre-deployment checks

## Debugging Tests

### Unit Tests
```bash
# Run specific test file
npm run test src/tests/components/MyComponent.test.tsx

# Run tests matching pattern
npm run test -- MyComponent

# Debug in browser
npm run test:ui
```

### E2E Tests
```bash
# Run with UI
npm run test:e2e:ui

# Debug mode
npx playwright test --debug

# Show browser
npx playwright test --headed

# Trace viewer
npx playwright show-trace trace.zip
```

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [React Testing Library](https://testing-library.com/react)
- [Playwright Documentation](https://playwright.dev/)
