# E2E Testing Issues & Workarounds

## Browser Automation Limitations

### Issue: Signup Card Selection
**Problem**: The "Standalone School" and "Group of Schools" cards are not accessible via the browser automation tool's accessibility snapshot.

**Root Cause**:
- Cards are rendered as `<Card>` components with `onClick` handlers
- They are not proper button elements
- Accessibility tree doesn't capture them as clickable elements

**Workaround**:
- Manual clicking required
- Or use browser DevTools console to execute: `document.querySelector('[onclick*="setSetupType"]').click()`
- Or navigate directly to form by setting URL parameter (if supported)

**Status**: ⚠️ Browser automation tool limitation

---

## Testing Strategy

### Option 1: Manual Testing (Recommended)
1. Open browser manually
2. Navigate to signup page
3. Click cards manually
4. Complete signup forms
5. Test authenticated flows

### Option 2: Browser Console Script
Execute in browser console:
```javascript
// Click Standalone School card
document.querySelectorAll('div[class*="Card"]')[0].click();

// Or find by text content
Array.from(document.querySelectorAll('*')).find(el =>
  el.textContent?.includes('Standalone School')
)?.click();
```

### Option 3: Direct URL Navigation
If the app supports URL parameters to set setupType, navigate to:
- `https://bright-path-ten.vercel.app/school-admin/signup?type=standalone`
- `https://bright-path-ten.vercel.app/school-admin/signup?type=group`

---

## Recommended Approach

Given the browser automation limitations, the best approach is:

1. **Create test accounts manually** via the UI
2. **Document the process** for future reference
3. **Test authenticated flows** once accounts are created
4. **Use browser automation** for pages that work well with it

---

## Test Account Creation Process

### Principal Account (Standalone School)
1. Go to: `https://bright-path-ten.vercel.app/school-admin/signup`
2. Click "Standalone School" card
3. Fill form:
   - First Name: Test
   - Last Name: Principal
   - Email: principal.test@brightpath.test
   - Password: TestPassword123!
   - Confirm Password: TestPassword123!
   - School Name: Test Academy
4. Click "Create Account"
5. Complete onboarding (if required)

### Other Accounts
- Create via Principal dashboard (Staff invitation)
- Or use SQL script: `scripts/create-test-accounts.sql`

