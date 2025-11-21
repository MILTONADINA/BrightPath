# Dialog Positioning Fix - Task 1

## Issue
Some windows/dialogs open partially or completely off-screen, making buttons like "Close" or "OK" inaccessible.

## Root Cause Analysis

### Components Checked
1. **Dialog** (`src/components/ui/dialog.tsx`) - ✅ Already fixed with viewport constraints
2. **AlertDialog** (`src/components/ui/alert-dialog.tsx`) - ❌ Missing viewport constraints - **FIXED**
3. **Sheet** (`src/components/ui/sheet.tsx`) - ✅ OK (slides from sides, doesn't need centering)
4. **CommandDialog** (`src/components/ui/command.tsx`) - ✅ Already fixed with viewport constraints

### Issues Found

#### AlertDialog Component
**Problem:** AlertDialog used fixed positioning with `left-[50%] top-[50%]` but lacked viewport constraints, causing dialogs to go off-screen on small viewports or with large content.

**Fix Applied:**
- Added mobile full-screen behavior (consistent with Dialog)
- Added viewport constraints using `min()` function:
  - `sm:max-w-[min(calc(100vw-2rem),32rem)]`
  - `sm:max-h-[min(calc(100vh-2rem),90vh)]`
- Added responsive overflow handling
- Added proper mobile/desktop transitions

## Testing Checklist

### Screen Sizes
- [ ] Mobile (320px - 640px)
- [ ] Tablet (641px - 1024px)
- [ ] Desktop (1025px+)
- [ ] Large Desktop (1920px+)

### Browser Zoom Levels
- [ ] 50% zoom
- [ ] 75% zoom
- [ ] 100% zoom (default)
- [ ] 125% zoom
- [ ] 150% zoom
- [ ] 200% zoom

### Browsers
- [ ] Chrome
- [ ] Firefox
- [ ] Safari
- [ ] Edge

### Dialog Types to Test
- [ ] Standard Dialog (DialogContent)
- [ ] Alert Dialog (AlertDialogContent)
- [ ] Confirmation Dialogs
- [ ] Form Dialogs
- [ ] Large Content Dialogs
- [ ] Small Content Dialogs

### Specific Scenarios
- [ ] Dialog opens from top of page
- [ ] Dialog opens from bottom of page
- [ ] Dialog opens from middle of page
- [ ] Dialog with long content (scrollable)
- [ ] Dialog with short content
- [ ] Multiple dialogs (stacked)
- [ ] Dialog on page with scroll

## Verification Steps

1. Open any dialog/modal in the app
2. Verify dialog is fully visible within viewport
3. Verify close button is accessible
4. Verify dialog content is scrollable if needed
5. Verify dialog works at different zoom levels
6. Verify dialog works on different screen sizes

## Files Modified

1. `src/components/ui/alert-dialog.tsx` - Added viewport constraints and mobile full-screen behavior

## Status

✅ **AlertDialog Fixed** - Now uses same viewport constraints as Dialog component
⏳ **Testing Required** - Need to verify across all scenarios listed above

## Next Steps

1. Test all dialog types across different screen sizes
2. Test at different browser zoom levels
3. Test in different browsers
4. Document any remaining issues
5. Fix any custom dialog components that don't use base Dialog/AlertDialog

