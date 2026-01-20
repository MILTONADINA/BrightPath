# Test Data

## Overview

Test data is managed through Supabase seeding and test fixtures.

---

## Test Tenants

| Tenant ID | Name | Purpose |
|-----------|------|---------|
| `11111111-1111-1111-1111-111111111111` | Demo School | E2E tests |
| `22222222-2222-2222-2222-222222222222` | Test Group | Multi-school tests |

---

## Test Users

### Local/Seeded Accounts (require db:seed)

| Email | Password | Role | Tenant |
|-------|----------|------|--------|
| `admin@test.com` | `testpass123` | admin | Demo School |
| `teacher@test.com` | `testpass123` | teacher | Demo School |
| `parent@test.com` | `testpass123` | parent | Demo School |
| `student@test.com` | `testpass123` | student | Demo School |
| `platform@test.com` | `testpass123` | platform_admin | All |

> **Note**: These accounts only work after running `npm run db:seed` or `npx supabase db reset`

### Production-Verified Test Accounts

| Email | Password | Role | Created |
|-------|----------|------|---------|
| `qa.test.admin@brightpath.app` | `TestAdmin2026!` | school_admin | 2026-01-18 |

> **Important**: These accounts exist in the live Supabase instance and can be used for manual/browser testing

---

## Seed Data

### Database Seeding

```bash
# Run seed script
npm run db:seed

# Or via Supabase
npx supabase db reset
```

### Seed File Location

`supabase/seed.sql`

---

## Test Data Contracts

### Students

- 50 test students per school
- Varied statuses (active, inactive, graduated)
- Sample grades and attendance

### Classes

- 5 classes per school
- Assigned teachers
- Student enrollments

### Invoices

- Mix of paid/unpaid/partial
- Various fee types

---

## Generating Test Data

```typescript
// Factory pattern
import { createTestStudent } from '../fixtures/factories';

const student = await createTestStudent({
  school_id: testSchoolId,
  status: 'active'
});
```

---

## Cleanup

After test runs:

```typescript
// In afterAll
await supabase
  .from('students')
  .delete()
  .eq('email', 'like', '%@test.com');
```

---

## Best Practices

1. **Isolate test data**: Use unique identifiers
2. **Clean up**: Remove test data after runs
3. **Deterministic**: Same input = same output
4. **Representative**: Mirror production patterns
