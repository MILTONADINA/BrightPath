# Testing Guide

## Testing Stack

- **Vitest** - Unit and integration testing
- **Playwright** - End-to-end testing
- **React Testing Library** - Component testing
- **@axe-core/react** - Accessibility testing

## Offline Testing

For testing offline PWA functionality locally, see [LOCAL-OFFLINE-TESTING.md](LOCAL-OFFLINE-TESTING.md).

## Running Tests

### Unit Tests

```bash
# Run all unit tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm run test -- src/tests/hooks/useStudents.test.ts
```

### E2E Tests

```bash
# Run all E2E tests
npm run test:e2e

# Run E2E tests with UI
npm run test:e2e:ui

# Run specific test
npx playwright test e2e/auth.spec.ts
```

### Accessibility Tests

```bash
npm run test:a11y
```

## Comprehensive Testing Guide

For a detailed testing checklist covering all critical flows, role-specific features, and edge cases, see [COMPREHENSIVE-TESTING-GUIDE.md](COMPREHENSIVE-TESTING-GUIDE.md).

## Test Structure

```
src/tests/
├── hooks/              # Hook tests
├── components/         # Component tests
├── lib/                # Utility tests
├── integration/        # Integration tests
├── security/           # Security tests
├── a11y/               # Accessibility tests
└── ...
```

## Writing Tests

### Unit Test Example

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from '@/components/ui/button';

describe('Button Component', () => {
  it('should render button with text', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });
});
```

### Integration Test Example

```typescript
import { describe, it, expect } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useStudents } from '@/hooks/useStudents';

describe('useStudents', () => {
  it('should fetch students', async () => {
    const { result } = renderHook(() => useStudents());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.data).toBeDefined();
  });
});
```

## Test Coverage

Current coverage:
- **Components:** 80%+
- **Hooks:** 85%+
- **Utilities:** 90%+
- **Integration:** 75%+

## Test Categories

### 1. Unit Testing

Unit tests verify individual functions and components in isolation.

**Coverage Areas:**
- Core domain logic (RBAC, entitlements, calculations)
- Utility functions
- React hooks
- Component rendering

**Run:**
```powershell
npm run test
npm run test:coverage
```

**Target Coverage:** 80%+ for core domain logic

### 2. Integration Testing

Integration tests verify components working together.

**Coverage Areas:**
- Hook + component interactions
- API integration (mocked)
- State management
- Data flow

**Run:**
```powershell
npm run test
```

### 3. System / E2E Testing

End-to-end tests verify complete user flows.

**Coverage Areas:**
- Authentication flows
- Role-specific dashboards
- Critical workflows (attendance, grades, payments)
- Offline → sync flows

**Run:**
```powershell
npm run test:e2e
npm run test:e2e:ui  # Interactive mode
```

**Test Files:**
- `e2e/auth.spec.ts` - Authentication
- `e2e/dashboard.spec.ts` - Dashboards
- `e2e/payments.spec.ts` - Payment flows
- `e2e/offline.spec.ts` - Offline functionality
- `e2e/student-management.spec.ts` - Student operations

See [E2E-TEST-PLAN.md](E2E-TEST-PLAN.md) for detailed scenarios.

### 4. Regression Testing

Regression tests ensure existing functionality still works after changes.

**Run:**
```powershell
# Run full test suite
npm run test
npm run test:e2e

# Run specific regression test suite
npx playwright test e2e/regression/
```

### 5. Performance Testing

Performance tests measure response times and resource usage.

**Baseline Metrics:**
```powershell
npm run performance:baseline
```

**Targets:**
- Initial JS bundle: < 512 KB
- Total JS bundle: < 5 MB
- CSS bundle: < 512 KB
- First Contentful Paint: < 1.8s
- Largest Contentful Paint: < 2.5s
- Time to Interactive: < 3.5s

**Load Testing:**
- Test with 1000+ students
- Test with 100+ classes
- Measure dashboard load times
- Measure list pagination performance

**Run Load Tests:**
```powershell
# Create load test script
node scripts/load-test.js

# Or use Playwright for load testing
npx playwright test e2e/performance/
```

### 6. Load / Stress Testing

Stress tests verify system behavior under high load.

**Scenarios:**
- Concurrent user sessions (10+)
- Large dataset operations (1000+ records)
- Rapid API requests
- Memory usage under load

**Tools:**
- Playwright (for browser-based load)
- Node scripts (for API load testing)

### 7. Security Testing

Security tests verify security controls and vulnerability prevention.

**Coverage:**
- Cross-tenant isolation
- Role-based access control
- Input validation (SQL injection, XSS)
- Authentication/authorization
- Dependency vulnerabilities

**Run:**
```powershell
# Static security checks
npm audit
npm run lint
node scripts/security-audit.js

# Behavioral security tests
npx playwright test e2e/security.spec.ts
```

See [SECURITY-TESTING.md](SECURITY-TESTING.md) for detailed security testing guide.

### 8. Usability Testing

Usability tests verify user experience and accessibility.

**Accessibility:**
```powershell
npm run test:a11y
```

**Coverage:**
- WCAG 2.2 AA compliance
- Keyboard navigation
- Screen reader support
- Color contrast
- Form labels and ARIA attributes

**Manual Checks:**
- Error messages are clear
- Loading states are visible
- Empty states are helpful
- Navigation is intuitive

### 9. Compatibility Testing

Compatibility tests verify app works across browsers and devices.

**Browsers:**
```powershell
# Run tests on all configured browsers
npx playwright test

# Run on specific browser
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

**Supported Browsers:**
- Chrome/Edge (Desktop) - Primary
- Chrome (Android) - Primary
- Firefox (Desktop) - Secondary
- Safari (iOS) - Limited PWA support

**Devices:**
- Desktop (1920x1080, 1366x768)
- Tablet (iPad, Android tablets)
- Mobile (iPhone, Android phones)

**Run Device Tests:**
```powershell
npx playwright test --project="Mobile Chrome - Pixel 5"
npx playwright test --project="Mobile Safari - iPhone 14"
```

## Test Execution Strategy

### Local Development

```powershell
# Quick feedback loop
npm run test:watch        # Unit tests in watch mode
npm run test:e2e:ui       # E2E tests with UI

# Before committing
npm run test              # All unit tests
npm run test:e2e          # All E2E tests
npm run lint              # Linting
npm run typecheck         # Type checking
```

### CI/CD Pipeline

```powershell
# Full test suite
npm run test              # Unit + integration
npm run test:coverage     # With coverage report
npm run test:e2e          # E2E tests (Chromium only in CI)
npm run test:a11y         # Accessibility tests
npm run lint              # Linting
npm run typecheck         # Type checking
npm audit                 # Security audit
```

### Pre-Release

```powershell
# Complete test suite
npm run test
npm run test:coverage
npm run test:e2e          # All browsers
npm run test:a11y
npm run performance:baseline
npm audit
node scripts/security-audit.js
```

## Test Data Management

### Seed Data

Local development uses seed data from `supabase/seed.sql`.

### Test Isolation

- Each test should be independent
- Use test fixtures for consistent data
- Clean up after tests
- Use transactions where possible

### Mocking

- Mock external APIs (payment providers)
- Mock Supabase for unit tests
- Use real Supabase for integration/E2E tests

## Continuous Improvement

### Test Metrics

Track:
- Test coverage percentage
- Test execution time
- Flaky test rate
- Bug detection rate

### Test Maintenance

- Review and update tests with code changes
- Remove obsolete tests
- Refactor slow tests
- Fix flaky tests immediately

For E2E test plans, see [E2E-TEST-PLAN.md](E2E-TEST-PLAN.md).
For security testing, see [SECURITY-TESTING.md](SECURITY-TESTING.md).
For offline testing, see [LOCAL-OFFLINE-TESTING.md](LOCAL-OFFLINE-TESTING.md).

