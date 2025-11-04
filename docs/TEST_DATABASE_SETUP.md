# Test Database Setup Guide

## Overview

For integration tests that need real database interactions, we use a dedicated test database instance.

## Setup Options

### Option 1: Use Supabase Test Project (Recommended)

1. **Create a test project in Supabase**
   - Go to https://app.supabase.com
   - Create new project: `schoolhub-test`
   - Note the credentials

2. **Run migrations on test database**
   ```bash
   # Set test database URL
   $env:SUPABASE_DB_URL = "postgresql://postgres:[PASSWORD]@db.[PROJECT_ID].supabase.co:5432/postgres"

   # Apply all migrations
   npx supabase db push --db-url $env:SUPABASE_DB_URL
   ```

3. **Configure test environment variables**
   Create `.env.test`:
   ```env
   TEST_SUPABASE_URL=https://[PROJECT_ID].supabase.co
   TEST_SUPABASE_ANON_KEY=[ANON_KEY]
   TEST_SUPABASE_SERVICE_ROLE_KEY=[SERVICE_ROLE_KEY]
   ```

4. **Seed test data**
   ```bash
   # Run test data seeding edge function
   curl -X POST https://[PROJECT_ID].supabase.co/functions/v1/seed-production-test-data \
     -H "Authorization: Bearer [SERVICE_ROLE_KEY]"
   ```

### Option 2: Local Supabase (Docker)

1. **Install Supabase CLI**
   ```bash
   npm install -g supabase
   ```

2. **Start local Supabase**
   ```bash
   supabase start
   ```

3. **Get local credentials**
   ```bash
   supabase status
   ```

4. **Configure test environment**
   ```env
   TEST_SUPABASE_URL=http://localhost:54321
   TEST_SUPABASE_ANON_KEY=[from supabase status]
   TEST_SUPABASE_SERVICE_ROLE_KEY=[from supabase status]
   ```

### Option 3: Mock-Only (Current Default)

For most unit tests, the enhanced Supabase mocks in `src/tests/setup/setup-tests.ts` are sufficient. No database setup needed.

## Test Database Client

Create `src/tests/setup/test-db-client.ts`:

```typescript
import { createClient } from '@supabase/supabase-js';

export const testSupabase = createClient(
  process.env.TEST_SUPABASE_URL || 'http://localhost:54321',
  process.env.TEST_SUPABASE_SERVICE_ROLE_KEY || 'mock-key'
);

// Helper to check if real DB is available
export function isTestDbAvailable(): boolean {
  return !!(process.env.TEST_SUPABASE_URL && process.env.TEST_SUPABASE_SERVICE_ROLE_KEY);
}

// Helper to skip tests if no DB
export function requireTestDb() {
  if (!isTestDbAvailable()) {
    console.log('Skipping test - TEST_SUPABASE_URL not configured');
    return true; // Skip test
  }
  return false;
}
```

## Usage in Tests

### With Mocks (Unit Tests)

```typescript
import { describe, it, expect } from 'vitest';
import { supabase } from '@/integrations/supabase/client';

describe('useStudents', () => {
  it('should fetch students', async () => {
    // Uses mocked supabase from setup-tests.ts
    const { data } = await supabase.from('students').select('*');
    expect(data).toBeDefined();
  });
});
```

### With Real DB (Integration Tests)

```typescript
import { describe, it, expect, beforeAll } from 'vitest';
import { testSupabase, requireTestDb } from '../setup/test-db-client';

describe('Students Integration Tests', () => {
  beforeAll(() => {
    if (requireTestDb()) return;
  });

  it('should create and fetch student', async () => {
    // Insert test student
    const { data: student, error } = await testSupabase
      .from('students')
      .insert({
        first_name: 'Test',
        last_name: 'Student',
        admission_number: 'TEST001',
        tenant_id: 'test-tenant-id',
        school_id: 'test-school-id'
      })
      .select()
      .single();

    expect(error).toBeNull();
    expect(student).toBeDefined();
    expect(student.first_name).toBe('Test');

    // Cleanup
    await testSupabase.from('students').delete().eq('id', student.id);
  });
});
```

## Test Data Management

### Fixtures

Create reusable test data in `src/tests/fixtures/`:

```typescript
// src/tests/fixtures/students.ts
export const mockStudent = {
  first_name: 'John',
  last_name: 'Doe',
  admission_number: 'ADM001',
  email: 'john.doe@test.com',
  class_id: 'mock-class-id',
  status: 'active',
};

export const mockStudents = [
  mockStudent,
  { ...mockStudent, first_name: 'Jane', admission_number: 'ADM002' },
  { ...mockStudent, first_name: 'Bob', admission_number: 'ADM003' },
];
```

### Cleanup Helpers

```typescript
// src/tests/setup/cleanup-helpers.ts
import { testSupabase } from './test-db-client';

export async function cleanupTestData(tableName: string, filters: Record<string, any> = {}) {
  let query = testSupabase.from(tableName).delete();

  Object.entries(filters).forEach(([key, value]) => {
    query = query.eq(key, value);
  });

  await query;
}

export async function cleanupAllTestData() {
  // Delete test data from all tables
  const tables = ['students', 'staff', 'invoices', 'payments', 'grades'];

  for (const table of tables) {
    await cleanupTestData(table, { tenant_id: 'test-tenant-id' });
  }
}
```

## Running Tests

### All Tests (with mocks)
```bash
npm run test
```

### Integration Tests Only (requires DB)
```bash
npm run test -- src/tests/integration
```

### Accessibility Tests
```bash
npm run test:a11y
```

### With Coverage
```bash
npm run test:coverage
```

## Continuous Integration

For GitHub Actions / CI:

```yaml
# .github/workflows/test.yml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: supabase/postgres:15.1.0.117
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Run unit tests
        run: npm run test

      - name: Run integration tests
        if: env.TEST_SUPABASE_URL
        run: npm run test -- src/tests/integration
        env:
          TEST_SUPABASE_URL: ${{ secrets.TEST_SUPABASE_URL }}
          TEST_SUPABASE_ANON_KEY: ${{ secrets.TEST_SUPABASE_ANON_KEY }}
          TEST_SUPABASE_SERVICE_ROLE_KEY: ${{ secrets.TEST_SUPABASE_SERVICE_ROLE_KEY }}
```

## Best Practices

1. **Use mocks for unit tests** - Fast, no setup needed
2. **Use real DB for integration tests** - Verify actual behavior
3. **Always cleanup test data** - Prevent pollution
4. **Use transactions when possible** - Rollback after test
5. **Seed predictable data** - Make tests deterministic
6. **Run integration tests in CI** - Catch DB issues early

## Troubleshooting

### Mocks not working
- Check `src/tests/setup/setup-tests.ts` is imported
- Verify mock is defined before test runs
- Use `vi.fn()` for function mocks

### Real DB connection fails
- Verify TEST_SUPABASE_URL is correct
- Check service role key permissions
- Ensure migrations are applied
- Test connectivity with `curl`

### Tests pass locally but fail in CI
- Check environment variables in CI
- Verify database is seeded consistently
- Check for timing issues (add awaits)
- Review CI logs for specific errors

## Next Steps

1. ✅ Enhanced Supabase mocks created
2. ✅ Accessibility test directory created
3. 🔄 Configure test database (optional, for integration tests)
4. 🔄 Seed test data
5. 🔄 Run full test suite
6. 🔄 Fix remaining integration test failures

