# Accessibility Guide (WCAG 2.2 AA Compliance)

## Overview

This guide ensures the application meets WCAG 2.2 AA accessibility standards. All UI components must be accessible to users with disabilities.

## Key Principles

1. **Perceivable**: Information must be presentable in ways users can perceive
2. **Operable**: Interface components must be operable via keyboard and assistive technologies
3. **Understandable**: Information and UI operation must be understandable
4. **Robust**: Content must be robust enough for assistive technologies

## Implementation Checklist

### ARIA Labels

#### Icon-Only Buttons
**Required**: All icon-only buttons must have `aria-label`

```tsx
// ❌ Bad - Missing aria-label
<Button variant="ghost" size="icon">
  <X className="h-4 w-4" />
</Button>

// ✅ Good - Has aria-label
<Button variant="ghost" size="icon" aria-label="Close dialog">
  <X className="h-4 w-4" />
</Button>

// ✅ Good - Using AccessibleButton (enforces aria-label)
<AccessibleButton variant="ghost" size="icon" aria-label="Close dialog">
  <X className="h-4 w-4" />
</AccessibleButton>
```

#### Form Inputs
**Required**: All inputs must have associated labels

```tsx
// ❌ Bad - Missing label
<input type="text" placeholder="Enter name" />

// ✅ Good - Explicit label
<label htmlFor="name-input">Name</label>
<input id="name-input" type="text" />

// ✅ Good - Using aria-label
<input type="text" aria-label="Enter your name" />

// ✅ Good - Using aria-labelledby
<div id="name-label">Name</div>
<input type="text" aria-labelledby="name-label" />
```

#### Images
**Required**: All images must have alt text

```tsx
// ❌ Bad - Missing alt
<img src="avatar.jpg" />

// ✅ Good - Descriptive alt
<img src="avatar.jpg" alt="User profile picture" />

// ✅ Good - Decorative images (aria-hidden)
<img src="decoration.svg" alt="" aria-hidden="true" />
```

### Keyboard Navigation

#### Tab Order
- Tab order must follow visual flow (top-to-bottom, left-to-right)
- All interactive elements must be keyboard accessible
- Focus must be visible (2px outline minimum)

#### Keyboard Shortcuts
- `Tab`: Navigate forward
- `Shift+Tab`: Navigate backward
- `Enter` / `Space`: Activate button/link
- `Esc`: Close modal/dialog
- Arrow keys: Navigate lists/menus

#### Focus Management
```tsx
// ✅ Good - Focus trap in modal
<Dialog>
  <DialogContent>
    {/* Focus trapped within dialog */}
    <Button>Save</Button>
  </DialogContent>
</Dialog>

// ✅ Good - Focus return after modal close
const [open, setOpen] = useState(false);
const triggerRef = useRef<HTMLButtonElement>(null);

return (
  <>
    <Button ref={triggerRef} onClick={() => setOpen(true)}>
      Open
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent onCloseAutoFocus={() => triggerRef.current?.focus()}>
        {/* Content */}
      </DialogContent>
    </Dialog>
  </>
);
```

### Screen Reader Support

#### Semantic HTML
```tsx
// ✅ Good - Proper heading hierarchy
<h1>Page Title</h1>
  <h2>Section Title</h2>
    <h3>Subsection Title</h3>

// ❌ Bad - Using divs for headings
<div className="text-2xl font-bold">Page Title</div>
```

#### ARIA Live Regions
```tsx
// ✅ Good - Announce dynamic content
<div aria-live="polite" aria-atomic="true" className="sr-only">
  {statusMessage}
</div>

// ✅ Good - Error announcements
<div role="alert" aria-live="assertive">
  {errorMessage}
</div>
```

#### Loading States
```tsx
// ✅ Good - Screen reader announcement
<Button disabled={isLoading} aria-busy={isLoading}>
  {isLoading ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      <span className="sr-only">Saving changes...</span>
      Saving...
    </>
  ) : (
    "Save"
  )}
</Button>
```

### Visual Accessibility

#### Color Contrast
- **Text**: Minimum 4.5:1 contrast ratio (WCAG AA)
- **Large text (18pt+)**: Minimum 3:1 contrast ratio
- **Interactive elements**: Minimum 3:1 contrast ratio

```tsx
// ✅ Good - Using semantic color tokens (meet contrast requirements)
<p className="text-foreground">Readable text</p>
<Button className="bg-primary text-primary-foreground">Button</Button>

// ❌ Bad - Direct colors (may not meet contrast)
<p className="text-gray-500">Low contrast text</p>
```

#### Motion
```tsx
// ✅ Good - Respect prefers-reduced-motion
@media (prefers-reduced-motion: reduce) {
  .animate-spin {
    animation: none;
  }
}

// ✅ Good - Conditional animation
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
<div className={prefersReducedMotion ? 'fade-in' : 'slide-in'}>
  Content
</div>
```

#### Text Size
- Minimum font size: 14px
- Line height: 1.5 minimum
- Maximum line width: 80 characters

### Skip Links

**Already implemented in `App.tsx`:**

```tsx
<a
  href="#main-content"
  className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-md"
>
  Skip to main content
</a>
<main id="main-content" tabIndex={-1}>
  {/* Main content */}
</main>
```

## Component-Specific Guidelines

### Buttons

```tsx
// ✅ Good - Accessible button with all states
<AccessibleButton
  variant="default"
  size="default"
  aria-label="Save student information"
  isLoading={isSaving}
  loadingText="Saving..."
  disabled={!isValid}
>
  Save
</AccessibleButton>
```

### Forms

```tsx
// ✅ Good - Accessible form
<form onSubmit={handleSubmit}>
  <div>
    <label htmlFor="email">Email Address</label>
    <input
      id="email"
      type="email"
      aria-describedby="email-error email-hint"
      aria-invalid={hasError}
      required
    />
    <span id="email-hint" className="sr-only">
      Enter your school email address
    </span>
    {hasError && (
      <span id="email-error" role="alert" aria-live="assertive">
        {errorMessage}
      </span>
    )}
  </div>
</form>
```

### Modals/Dialogs

```tsx
// ✅ Good - Accessible dialog
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent
    aria-labelledby="dialog-title"
    aria-describedby="dialog-description"
  >
    <DialogHeader>
      <DialogTitle id="dialog-title">Confirm Action</DialogTitle>
      <DialogDescription id="dialog-description">
        Are you sure you want to proceed?
      </DialogDescription>
    </DialogHeader>
    {/* Content */}
  </DialogContent>
</Dialog>
```

### Tables

```tsx
// ✅ Good - Accessible table
<table>
  <caption className="sr-only">Student grades for Mathematics</caption>
  <thead>
    <tr>
      <th scope="col">Student</th>
      <th scope="col">Grade</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">John Doe</th>
      <td>A</td>
    </tr>
  </tbody>
</table>
```

## Testing

### Automated Testing

```tsx
// Using jest-axe
import { axe, toHaveNoViolations } from 'jest-axe';

expect.extend(toHaveNoViolations);

it('should have no accessibility violations', async () => {
  const { container } = render(<MyComponent />);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```

### Manual Testing Checklist

- [ ] All interactive elements keyboard accessible
- [ ] Tab order follows visual flow
- [ ] Focus visible on all elements
- [ ] No keyboard traps
- [ ] Screen reader tested (NVDA/JAWS/VoiceOver)
- [ ] Color contrast verified (WebAIM Contrast Checker)
- [ ] Motion respects prefers-reduced-motion
- [ ] All images have alt text
- [ ] All forms have labels
- [ ] All icons have aria-labels
- [ ] Error messages announced
- [ ] Loading states announced

## Common Issues & Fixes

### Issue: Missing aria-label on icon button
**Fix**: Add `aria-label` prop
```tsx
<Button size="icon" aria-label="Delete item">
  <Trash2 />
</Button>
```

### Issue: Form input without label
**Fix**: Add explicit label or aria-label
```tsx
<label htmlFor="input-id">Label</label>
<input id="input-id" />
```

### Issue: Low color contrast
**Fix**: Use semantic color tokens
```tsx
// Replace direct colors with semantic tokens
text-gray-500 → text-muted-foreground
bg-blue-500 → bg-primary
```

### Issue: Keyboard trap
**Fix**: Ensure focus can escape modals
```tsx
<Dialog onCloseAutoFocus={(e) => {
  // Return focus to trigger
  triggerRef.current?.focus();
}}>
```

## Resources

- [WCAG 2.2 Guidelines](https://www.w3.org/WAI/WCAG22/quickref/)
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [axe DevTools](https://www.deque.com/axe/devtools/)

## Migration Checklist

When updating components for accessibility:

- [ ] Add aria-labels to icon-only buttons
- [ ] Add labels to form inputs
- [ ] Add alt text to images
- [ ] Verify keyboard navigation
- [ ] Test with screen reader
- [ ] Check color contrast
- [ ] Add loading state announcements
- [ ] Add error announcements
- [ ] Verify focus management
- [ ] Test with prefers-reduced-motion

