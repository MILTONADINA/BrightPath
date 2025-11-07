# Bundle Optimization Guide

**Target:** Initial JS bundle <300KB gzipped
**Current Status:** Monitoring enabled
**Date:** November 7, 2025

---

## Current Bundle Analysis

### Bundle Structure

```
dist/assets/
├── index-[hash].js          # Entry chunk (React, core app)
├── vendor-react-[hash].js   # React ecosystem
├── vendor-zod-[hash].js     # Validation library
├── vendor-forms-[hash].js   # Form handling
├── vendor-data-[hash].js    # Supabase, React Query
├── vendor-ui-[hash].js      # UI components
├── vendor-i18n-[hash].js    # Internationalization
├── vendor-other-[hash].js   # Other vendor code
└── route-[name]-[hash].js   # Route-specific chunks
```

### Size Targets

| Chunk Type | Target | Actual | Status |
|------------|--------|--------|--------|
| Initial chunk | <300 KB | TBD | 🔍 Needs measurement |
| Route chunks | <100 KB | TBD | 🔍 Needs measurement |
| Total JS | <1 MB | TBD | 🔍 Needs measurement |

---

## Optimization Strategies

### 1. Code Splitting

**Already Implemented:**
- ✅ Route-level splitting
- ✅ Vendor chunking
- ✅ React in entry chunk (prevents TDZ errors)

**Recommendations:**
- Consider splitting large vendor chunks further
- Lazy load non-critical UI components
- Split analytics and monitoring code

### 2. Tree Shaking

**Ensure Proper Imports:**

```typescript
// ❌ Bad: Imports entire library
import _ from 'lodash';

// ✅ Good: Imports only what's needed
import { debounce } from 'lodash-es';
```

**Check These Libraries:**
- lodash → lodash-es
- date-fns → use specific imports
- lucide-react → already optimized
- recharts → consider lighter alternative

### 3. Dependency Optimization

**Large Dependencies to Review:**

```bash
# Run bundle analyzer
npm run build:analyze

# Check dependency sizes
npx npkill  # Remove unused node_modules
```

**Consider Alternatives:**
- `xlsx` (large) → `papaparse` for CSV only
- `recharts` → `chart.js` or `victory` (smaller)
- `react-icons` → `lucide-react` only (already done)

### 4. Dynamic Imports

**Critical Imports (Stay in Entry):**
- React
- ReactDOM
- Router
- Auth context

**Can be Lazy Loaded:**
- PDF generation
- Excel export
- Charts and analytics
- Admin panels
- Settings pages

**Example:**
```typescript
// Lazy load heavy components
const AnalyticsDashboard = lazy(() => import('./pages/Analytics'));
const PDFGenerator = lazy(() => import('./lib/pdf-generator'));
```

---

## Bundle Size CI

### CI Workflow

The GitHub Actions workflow (`.github/workflows/bundle-size.yml`) automatically:
1. Builds the application on every PR
2. Calculates bundle sizes
3. Fails if initial chunk >300KB
4. Warns if total JS >1MB
5. Comments size report on PR

### Local Testing

```bash
# Build and analyze
npm run build
npm run build:analyze

# Check gzipped sizes
find dist/assets -name "*.js" -exec gzip -c {} \; -exec du -h {}.gz \;

# Detailed analysis with rollup-plugin-visualizer
npm run build:analyze
open stats.html  # Visual bundle breakdown
```

---

## Performance Budget

### Hard Limits (CI Fails)

- Initial JavaScript: 300 KB gzipped
- Initial CSS: 50 KB gzipped
- Total page weight (FCP): 500 KB

### Soft Limits (Warnings)

- Total JavaScript: 1 MB
- Total CSS: 100 KB
- Total assets: 2 MB
- Number of requests: 50

### Lighthouse Budgets

```json
{
  "resourceSizes": [
    {
      "resourceType": "script",
      "budget": 300
    },
    {
      "resourceType": "stylesheet",
      "budget": 50
    },
    {
      "resourceType": "image",
      "budget": 200
    },
    {
      "resourceType": "total",
      "budget": 500
    }
  ]
}
```

---

## Monitoring

### Automated Monitoring

- GitHub Actions on every PR
- Bundle size trending over time
- Alert on size increases >10%

### Manual Checks

**Weekly:**
- Review bundle analyzer report
- Check for new large dependencies
- Review lazy loading effectiveness

**Monthly:**
- Comprehensive bundle audit
- Dependency cleanup
- Remove unused code

---

## Common Issues & Solutions

### Issue: Bundle Size Suddenly Increased

**Diagnosis:**
```bash
# Compare with previous build
npm run build
git checkout HEAD~1
npm run build
# Compare dist/ sizes
```

**Solutions:**
- Check recently added dependencies
- Review new imports
- Check for duplicated code
- Verify tree shaking working

### Issue: Initial Chunk Too Large

**Solutions:**
1. Move non-critical imports to lazy loading
2. Check if vendor chunks properly split
3. Review entry point imports
4. Consider async initialization for heavy libraries

### Issue: Many Small Chunks

**Problem:** HTTP/2 overhead from too many requests

**Solution:**
```typescript
// vite.config.ts
output: {
  manualChunks: {
    // Group related modules
    'ui-components': [
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      // ... other UI components
    ],
  },
}
```

---

## Best Practices

### Do's

✅ **Lazy load route components**
✅ **Split vendor code**
✅ **Use tree-shaking friendly imports**
✅ **Compress with Brotli/Gzip**
✅ **Minify in production**
✅ **Use CDN for static assets**
✅ **Monitor bundle size in CI**

### Don'ts

❌ **Don't import entire libraries**
❌ **Don't bundle moment.js (use date-fns)**
❌ **Don't duplicate dependencies**
❌ **Don't bundle source maps in production**
❌ **Don't ignore bundle warnings**

---

## Tools

### Analysis Tools

- **Vite Bundle Visualizer:** `npm run build:analyze`
- **Webpack Bundle Analyzer:** (if using webpack)
- **Source Map Explorer:** `npx source-map-explorer dist/assets/*.js`

### Size Checking

- **bundlephobia.com:** Check package sizes before installing
- **packagephobia.com:** Check install size
- **npm ls:** Check dependency tree

---

## Optimization Checklist

### Before Every Release

- [ ] Run bundle analyzer
- [ ] Check initial chunk size (<300KB)
- [ ] Verify lazy loading working
- [ ] Check for duplicate dependencies
- [ ] Review dependency updates
- [ ] Test on slow connections
- [ ] Validate Lighthouse score

### Quarterly Review

- [ ] Comprehensive bundle audit
- [ ] Remove unused dependencies
- [ ] Update optimization strategy
- [ ] Review loading performance
- [ ] Update bundle budgets if needed

---

## Results Tracking

### Track Over Time

| Date | Initial Chunk | Total JS | Notes |
|------|---------------|----------|-------|
| Nov 2025 | TBD | TBD | Initial measurement |
| | | | |

### Goals

- Q1 2026: Initial chunk <250KB
- Q2 2026: Total JS <800KB
- Q3 2026: Lighthouse score 95+

---

**Last Updated:** November 7, 2025
**Owner:** Frontend Team

