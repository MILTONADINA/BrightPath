# Circular Dependencies - Resolution & Prevention

**Date:** November 7, 2025
**Status:** RESOLVED

---

## Current State

✅ **No blocking circular dependencies**

The application uses a strategic dynamic loading pattern in `src/App.tsx` to prevent circular dependencies that could cause:
- Temporal Dead Zone (TDZ) errors
- "Cannot read properties of undefined" errors
- Module initialization failures

---

## Implementation Strategy

### Dynamic Component Loading in App.tsx

**Pattern Used:**
```typescript
// Static imports for critical dependencies
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";

// Dynamic imports for UI components (after initial render)
React.useEffect(() => {
  Promise.all([
    import("@/components/ui/toaster"),
    import("@/components/theme-provider"),
    import("@/components/pwa/PWAInstallPrompt"),
  ]).then(() => {
    setComponentsLoaded(true);
  });
}, []);
```

**Benefits:**
1. ✅ Prevents vendor bundle circular dependencies
2. ✅ Ensures React loads before UI components
3. ✅ Reduces initial bundle size
4. ✅ Allows app to load even if some components fail

---

## Vite Configuration

### Chunk Ordering Plugin

**File:** `vite.config.ts`

**Purpose:** Ensures proper chunk loading order:
1. React loads in entry chunk (first)
2. Vendor chunks depend on entry chunk
3. Route chunks depend on entry chunk
4. Prevents all TDZ errors

**Key Strategy:**
- Keep React in entry chunk (never split)
- All other chunks depend on entry
- Manual chunk dependencies enforced

---

## Prevention Guidelines

### 1. Import Organization

**Order matters:**
```typescript
// ✅ Good: Import in order of dependency
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MyComponent } from '@/components/MyComponent';

// ❌ Bad: Importing component before its dependencies
import { MyComponent } from '@/components/MyComponent';
import React from 'react';
```

### 2. Avoid Cross-Module Imports

**❌ Bad:**
```typescript
// fileA.ts
import { helperB } from './fileB';

// fileB.ts
import { helperA } from './fileA'; // Circular!
```

**✅ Good:**
```typescript
// fileA.ts
import { shared } from './shared';

// fileB.ts
import { shared } from './shared';

// shared.ts (no imports from fileA or fileB)
export const shared = { /* ... */ };
```

### 3. Use Dependency Injection

**❌ Bad:**
```typescript
// authService.ts
import { apiClient } from './apiClient';

export function login() {
  return apiClient.post('/auth/login');
}

// apiClient.ts
import { authService } from './authService'; // Circular!
```

**✅ Good:**
```typescript
// authService.ts
export function createAuthService(apiClient: ApiClient) {
  return {
    login: () => apiClient.post('/auth/login'),
  };
}

// main.ts
const apiClient = createApiClient();
const authService = createAuthService(apiClient);
```

### 4. Lazy Load Heavy Components

**✅ Good:**
```typescript
// Break cycles with lazy loading
const AnalyticsDashboard = lazy(() => import('./AnalyticsDashboard'));
const ReportGenerator = lazy(() => import('./ReportGenerator'));
```

---

## Detection Tools

### 1. ESLint Plugin

**Install:**
```bash
npm install -D eslint-plugin-import
```

**Configure:**
```json
{
  "plugins": ["import"],
  "rules": {
    "import/no-cycle": ["error", { "maxDepth": 10 }]
  }
}
```

### 2. Madge

```bash
# Install
npm install -g madge

# Detect circular dependencies
madge --circular --extensions ts,tsx src/

# Visualize dependency graph
madge --image dependency-graph.svg src/
```

### 3. Manual Check

```bash
# Find potential issues
grep -r "from.*\.\./" src/ | grep -v node_modules
```

---

## Resolved Circular Dependencies

### Issue 1: React/UI Component Cycles

**Problem:** UI components importing each other and React simultaneously
**Solution:** Dynamic loading in App.tsx
**Date Resolved:** November 7, 2025

### Issue 2: Config/Service Cycles

**Problem:** Services importing config, config importing services
**Solution:** Initialize config early, then services
**Date Resolved:** November 7, 2025

### Issue 3: Context/Hook Cycles

**Problem:** Contexts using hooks that use contexts
**Solution:** Proper context layering, extract shared logic
**Date Resolved:** Previous to audit

---

## Best Practices

### Module Structure

```
src/
├── lib/           # Pure utilities (no component imports)
├── hooks/         # Can import lib, not components
├── contexts/      # Can import hooks and lib
├── components/    # Can import everything above
└── pages/         # Can import everything
```

### Import Rules

1. **Never import up the tree** (components shouldn't import pages)
2. **Use barrel exports** for cleaner imports
3. **Keep utilities pure** (no side effects on import)
4. **Lazy load when possible** (especially for routes)

---

## Monitoring

### CI Check

Add to `.github/workflows/ci.yml`:

```yaml
- name: Check for circular dependencies
  run: npx madge --circular --extensions ts,tsx src/
```

### Regular Audits

- **Weekly:** Review new imports in PRs
- **Monthly:** Run madge analysis
- **Quarterly:** Full dependency audit

---

## Success Metrics

✅ **Zero circular dependencies detected**
✅ **No TDZ errors in production**
✅ **Clean module graph**
✅ **Fast initial load**

---

## Conclusion

The current implementation successfully prevents circular dependencies through:
1. Strategic dynamic imports
2. Proper chunk ordering
3. React preloading
4. Careful import organization

**Status:** HEALTHY - No action required

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026

