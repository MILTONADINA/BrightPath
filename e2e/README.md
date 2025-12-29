# E2E Testing Guide

## Overview

This directory contains **113+ end-to-end test files** with **580+ test cases** for the BrightPath application, providing comprehensive coverage of all features and integration workflows.

**See [docs/E2E_TEST_COMPREHENSIVE_ANALYSIS.md](../docs/E2E_TEST_COMPREHENSIVE_ANALYSIS.md) for complete test coverage analysis.**

## Test Files

### New Feature Tests

1. **graphql-api.spec.ts** - GraphQL API tests
   - Playground access
   - Student queries and mutations
   - Search functionality
   - Error handling

2. **search.spec.ts** - Meilisearch integration tests
   - Global multi-entity search
   - Student-specific search
   - Typo tolerance
   - Pagination
   - Health checks

3. **export.spec.ts** - Data export tests
   - CSV export (students, grades)
   - Excel export with styling
   - PDF export with validation
   - Content-type verification

4. **notifications.spec.ts** - Notification system tests
   - Notification CRUD operations
   - Read/unread filtering
   - Mark all as read
   - Deletion

5. **calendar.spec.ts** - Calendar integration tests
   - Event CRUD operations
   - iCal export
   - Academic year calendar creation
   - Conflict detection

6. **redis-integration.spec.ts** - Redis tests
   - Connection testing
   - Caching with TTL
   - Rate limiting
   - Session storage
   - Pub/sub messaging

7. **queues.spec.ts** - BullMQ queue tests
   - Email queue processing
   - Report generation queue
   - SMS queue
   - Import queue

8. **integration-flows.spec.ts** - Complete workflow tests
   - Student enrollment flow
   - Grade posting flow
   - Fee payment flow
   - Attendance tracking flow
   - Academic calendar flow

## Prerequisites

### Complete Setup Commands (Windows PowerShell)

```powershell
# 1. Install dependencies
npm install

# 2. Configure environment variables (.env.local)
# VITE_SUPABASE_URL=https://your-project.supabase.co
# VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key
# SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
# REDIS_HOST=localhost
# REDIS_PORT=6379
# REDIS_PASSWORD=dev_redis_password
# BACKEND_URL=http://localhost:3001

# 3. Start Supabase (if using local)
supabase start

# 4. Create test users (REQUIRED)
npx tsx scripts/create-test-users.ts

# 5. Start optional services (for specific tests)
docker compose up -d redis meilisearch

# 6. Start backend server (optional, for API tests)
npx tsx server/unified-server.ts

# 7. Verify prerequisites
npx tsx scripts/check-e2e-prerequisites.ts

# 8. Run E2E tests
npm run test:e2e
```

### Services Required

| Service | Required | Command | Purpose |
|---------|----------|---------|---------|
| **Supabase** | ✅ YES | `supabase start` | Database, Auth |
| **Test Users** | ✅ YES | `npx tsx scripts/create-test-users.ts` | Authentication tests |
| **Frontend** | Auto | Started by Playwright | UI testing |
| **Redis** | Optional | `docker compose up -d redis` | Caching tests |
| **Meilisearch** | Optional | `docker compose up -d meilisearch` | Search tests |
| **Backend API** | Optional | `npx tsx server/unified-server.ts` | GraphQL, export tests |

### Test Users (Created by create-test-users.ts)

| Email | Role | Dashboard |
|-------|------|-----------|
| `platform.admin@test.schoolhub` | Platform Admin | /platform-admin |
| `owner@test.schoolhub` | Owner | /owner |
| `principal@test.schoolhub` | Principal | /principal |
| `admin@test.schoolhub` | Admin | /admin |
| `finance@test.schoolhub` | Finance | /finance |
| `teacher@test.schoolhub` | Teacher | /teacher |
| `parent@test.schoolhub` | Parent | /parent |
| `student@test.schoolhub` | Student | /student |

**Password for all test users:** `Test@2025!`

## Running Tests

### Run All E2E Tests

```bash
npm run test:e2e
```

### Run Specific Test File

```bash
npx playwright test e2e/graphql-api.spec.ts
```

### Run in UI Mode (Interactive)

```bash
npm run test:e2e:ui
```

### Run with Specific Browser

```bash
npx playwright test --project=chromium
npx playwright test --project=firefox
npx playwright test --project=webkit
```

### Run Tests in Headed Mode

```bash
npx playwright test --headed
```

## Environment Variables

Create `.env.test` file:

```env
# Backend
VITE_API_URL=http://localhost:3000
VITE_GRAPHQL_URL=http://localhost:3000/graphql

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=dev_redis_password

# Meilisearch
MEILISEARCH_HOST=http://localhost:7700
MEILISEARCH_API_KEY=dev_master_key_min_16_chars
```

## Test Coverage

### Features Tested

- ✅ GraphQL API (queries, mutations, search)
- ✅ Full-text search (Meilisearch)
- ✅ Data export (CSV, Excel, PDF)
- ✅ Notifications (multi-channel)
- ✅ Calendar (events, iCal export)
- ✅ Redis (caching, sessions, pub/sub)
- ✅ BullMQ queues (placeholders)
- ✅ Integration workflows

### Integration Workflows Tested

1. **Student Enrollment** - GraphQL → Search → Calendar → Export
2. **Grade Posting** - Grades API → Notifications → Export
3. **Fee Payment** - Payment → Notifications → Receipt
4. **Attendance** - Marking → Notifications → Export
5. **Academic Calendar** - Creation → Export to iCal

## Debugging Tests

### View Test Results

```bash
npx playwright show-report
```

### Debug Specific Test

```bash
npx playwright test --debug e2e/graphql-api.spec.ts
```

### Generate Trace

```bash
npx playwright test --trace on
```

View trace:
```bash
npx playwright show-trace trace.zip
```

## CI/CD Integration

Tests are configured to run in GitHub Actions. See `.github/workflows/` for configuration.

## Writing New Tests

### Template

```typescript
import { test, expect } from '@playwright/test';

test.describe('Feature Name', () => {
  test('should do something', async ({ request }) => {
    const response = await request.get('http://localhost:3000/api/endpoint');
    
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    
    expect(data).toHaveProperty('expectedField');
  });
});
```

### Best Practices

1. **Isolation** - Each test should be independent
2. **Cleanup** - Clean up test data after each test
3. **Descriptive names** - Use clear test descriptions
4. **Assertions** - Include meaningful assertions
5. **Timeouts** - Use appropriate timeouts for async operations

## Known Issues

1. **Queue Tests** - BullMQ tests are placeholders; require monitoring endpoints
2. **Redis Pub/Sub** - May need longer timeouts on slower machines
3. **Search Indexing** - Add delays after data creation for search tests

## Support

For issues or questions, consult:
- Playwright docs: https://playwright.dev
- Project README: ../README.md
- Implementation docs: ../docs/
