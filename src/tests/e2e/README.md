# E2E Test Guidelines

## Mobile Testing

Mobile device configurations are defined in `playwright.config.ts` as projects:
- **@mobile**: Uses iPhone 12 viewport
- **@desktop**: Uses default desktop viewport

### IMPORTANT: Do NOT use `test.use()` inside `test.describe()` blocks

This pattern is **INVALID** and will cause errors:
```typescript
// ❌ WRONG
test.describe('Mobile Tests', () => {
  test.use({ ...devices['iPhone 12'] }); // ERROR!
  // tests...
});
```

**Correct patterns:**

### Option 1: Use project configuration (recommended)
```typescript
// Tests will run in both desktop and mobile projects automatically
test.describe('Navigation Tests', () => {
  test('should navigate', async ({ page }) => {
    // Runs on both desktop and mobile
  });
});
```

### Option 2: Use test.use() at top level
```typescript
// Apply to ALL tests in the file
test.use({ ...devices['iPhone 12'] });

test.describe('Mobile Tests', () => {
  test('mobile test', async ({ page }) => {
    // Uses iPhone 12 viewport
  });
});
```

### Option 3: Skip describe blocks for mobile tests
```typescript
test.use({ ...devices['iPhone 12'] });

test('mobile test 1', async ({ page }) => {
  // Uses iPhone 12
});

test('mobile test 2', async ({ page }) => {
  // Uses iPhone 12
});
```

## Current Status

Mobile test files have `test.use()` inside `describe()` blocks - needs refactoring.
Temporarily disabled until refactored.


