# Testing

## Test Suite Overview

| Type          | Count     | Command             |
| ------------- | --------- | ------------------- |
| Unit Tests    | 81 files  | `npm run test`      |
| E2E Tests     | 131 tests | `npm run test:e2e`  |
| Accessibility | 70+ tests | `npm run test:a11y` |

## Running Tests

```bash
# All unit tests
npm run test

# Unit tests with coverage
npm run test:coverage

# E2E tests
npm run test:e2e

# E2E with UI
npm run test:e2e:ui

# Single test file
npm run test -- src/tests/hooks/useAuth.test.ts
```

## Test Structure

```
src/tests/
├── components/     # Component tests
├── hooks/          # Hook tests
├── services/       # Service tests
├── integration/    # Integration tests
├── accessibility/  # A11y tests
├── security/       # Security tests
├── boundary/       # Edge case tests
└── i18n/           # Localization tests

e2e/
├── critical-paths.spec.ts
├── navigation.spec.ts
├── mobile.spec.ts
└── helpers/
    └── auth.ts     # Test user helpers
```

## Test User Credentials

```
Email: admin@test.schoolhub
Password: Test@2025!
```

All test users:

- platform.admin@test.schoolhub
- owner@test.schoolhub
- principal@test.schoolhub
- admin@test.schoolhub
- teacher@test.schoolhub
- finance@test.schoolhub
- parent@test.schoolhub
- student@test.schoolhub

## Mocking

```typescript
// Supabase mock
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => mockSupabaseClient,
}));
```

## CI Configuration

Tests run automatically on:

- Pull requests
- Push to main branch

Required checks:

- ✅ Unit tests pass
- ✅ E2E tests pass
- ✅ TypeScript compiles
- ✅ ESLint clean
