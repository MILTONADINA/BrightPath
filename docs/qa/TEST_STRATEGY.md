# Test Strategy

## Testing Philosophy

- **Shift Left**: Catch bugs early with unit tests
- **Confidence**: E2E tests verify critical user flows
- **Speed**: Fast feedback loop for developers

---

## Test Pyramid

```
           ╱╲
          ╱  ╲        E2E Tests (Playwright)
         ╱────╲       ~20 critical flows
        ╱      ╲
       ╱────────╲     Integration Tests
      ╱          ╲    ~50 API/hook tests
     ╱────────────╲
    ╱              ╲  Unit Tests (Vitest)
   ╱────────────────╲ ~1000+ test cases
```

---

## Test Types

| Type | Tool | Coverage | Run Time |
|------|------|----------|----------|
| Unit | Vitest | Components, utils, hooks | ~2 min |
| Integration | Vitest | API calls, state management | ~3 min |
| E2E | Playwright | Full user flows | ~10 min |
| Accessibility | axe-core | WCAG compliance | ~2 min |

---

## Coverage Targets

| Category | Target | Current |
|----------|--------|---------|
| Statements | 80% | ✅ Met |
| Branches | 75% | ✅ Met |
| Functions | 80% | ✅ Met |
| Lines | 80% | ✅ Met |

---

## What to Test

### Always Test
- Authentication flows
- RBAC enforcement
- Data validation
- Payment processing
- Error handling

### Test Selectively
- UI component rendering
- Form interactions
- Navigation

### Skip Testing
- Third-party libraries
- Supabase internal behavior

---

## Definition of Done

A feature is "done" when:

1. ✅ Unit tests written and passing
2. ✅ Integration tests for API calls
3. ✅ E2E test if critical flow
4. ✅ No console errors in browser
5. ✅ Accessibility check passed
6. ✅ Code review approved

---

## Running Tests

```bash
# Unit tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage

# E2E tests
npm run test:e2e
```

See [E2E_GUIDE.md](E2E_GUIDE.md) for Playwright specifics.
