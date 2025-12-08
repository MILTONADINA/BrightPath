# Observability & Monitoring Guide

## Overview

This document describes the observability setup for BrightPath, including error monitoring, performance tracking, and logging strategies.

---

## Error Monitoring

### Sentry Integration

BrightPath uses [Sentry](https://sentry.io) for error tracking.

**Configuration:**

```typescript
// src/integrations/sentry/config.ts
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  tracesSampleRate: 0.1, // 10% of transactions
  replaysSessionSampleRate: 0.05,
});
```

**Setup Steps:**

1. Create a Sentry project at sentry.io
2. Set `VITE_SENTRY_DSN` in your `.env.production`

---

## Performance Monitoring

### Web Vitals

Core Web Vitals are tracked using the `web-vitals` package:

- **LCP** (Largest Contentful Paint) - Target: < 2.5s
- **FID** (First Input Delay) - Target: < 100ms
- **CLS** (Cumulative Layout Shift) - Target: < 0.1

**Dashboard:** Sentry Performance tab

### Database Performance

Use Supabase Dashboard → Performance Insights:

- Query execution times
- Connection pool usage
- RLS policy overhead

---

## Logging

### Production Logger

```typescript
import { prodConsole } from "@/lib/production-logger";

// Only logs in development (filtered in production)
prodConsole.log("Debug info");
prodConsole.error("Error:", error); // Always logged
```

### Audit Logs

Sensitive operations are logged to the `audit_logs` table:

- Student CRUD
- Payment transactions
- Role changes
- Login attempts

---

## Recommended Alerts

| Metric          | Threshold | Channel   |
| --------------- | --------- | --------- |
| Error rate      | > 5/min   | Slack     |
| LCP             | > 4s      | Email     |
| Failed payments | > 3/hour  | PagerDuty |

---

## Supabase Observability

Access via Supabase Dashboard:

1. **Edge Functions Logs:** Realtime function execution
2. **Postgres Logs:** Query performance
3. **Auth Logs:** Login/signup events
4. **Storage Logs:** File operations

---

## Health Checks

The application exposes no explicit health endpoint, but you can verify status by:

1. Loading the home page (should return 200)
2. Checking Supabase connection via the Auth context
