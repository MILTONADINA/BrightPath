# Button Design System

## Overview

Buttons are the primary way users interact with the application. This guide ensures consistent button usage across the entire system.

## Button Hierarchy

### 1. Default (Primary)
**Usage:** Main actions, primary CTAs
**Examples:** Submit, Save, Create, Sign Up, Continue

```tsx
<Button>Submit</Button>
<Button size="lg">Get Started</Button>
```

**When to use:**
- Primary action on a page/form
- Main call-to-action
- Confirming actions
- Max 1-2 per screen

### 2. Secondary
**Usage:** Supporting actions alongside primary buttons
**Examples:** Cancel (in dialogs), Back, Skip

```tsx
<Button variant="secondary">Cancel</Button>
<Button variant="secondary">Back</Button>
```

**When to use:**
- Secondary action in context of primary
- Cancel/dismiss actions
- Navigation backwards
- Use alongside default variant

### 3. Outline
**Usage:** Neutral actions, alternatives
**Examples:** View Details, Learn More, Edit, Filters

```tsx
<Button variant="outline">View Details</Button>
<Button variant="outline">Learn More</Button>
```

**When to use:**
- Neutral actions without heavy emphasis
- Alternative actions
- Multiple equal-weight options
- List item actions

### 4. Ghost
**Usage:** Minimal tertiary actions
**Examples:** Close, Dismiss, Icon-only actions, Menu items

```tsx
<Button variant="ghost">Close</Button>
<Button variant="ghost" size="icon"><X /></Button>
```

**When to use:**
- Tertiary actions
- Icon-only buttons
- Sidebar/menu items
- Actions that need minimal visual weight

### 5. Link
**Usage:** Text-only actions
**Examples:** Read more, View all, Learn more

```tsx
<Button variant="link">Read more</Button>
<Button variant="link">View all students</Button>
```

**When to use:**
- Inline text actions
- Low-emphasis navigation
- Actions within text content

### 6. Destructive
**Usage:** Dangerous/irreversible actions
**Examples:** Delete, Remove, Deactivate, Suspend

```tsx
<Button variant="destructive">Delete Account</Button>
<Button variant="destructive">Remove Student</Button>
```

**When to use:**
- Deleting data
- Irreversible actions
- Potentially harmful operations
- Always confirm with dialog

### 7. Success
**Usage:** Positive confirmations
**Examples:** Approve, Confirm, Accept, Activate

```tsx
<Button variant="success">Approve</Button>
<Button variant="success">Activate</Button>
```

**When to use:**
- Approving items
- Confirming positive actions
- Activating features
- Success states

### 8. Accent
**Usage:** Special promotional CTAs
**Examples:** Upgrade, Get Started, Premium features

```tsx
<Button variant="accent">Upgrade to Pro</Button>
<Button variant="accent">Get Started</Button>
```

**When to use:**
- Marketing/promotional actions
- Upgrade prompts
- Special feature highlights
- Landing page CTAs

## Button Sizes

```tsx
<Button size="sm">Small</Button>      // h-9, compact spaces
<Button size="default">Default</Button> // h-10, standard
<Button size="lg">Large</Button>      // h-12, hero CTAs
<Button size="icon">Icon</Button>     // h-10 w-10, square
```

**Size Guidelines:**
- **sm**: Tight spaces, table actions, tags
- **default**: Standard UI buttons (most common)
- **lg**: Hero sections, important CTAs, landing pages
- **icon**: Icon-only buttons (always include aria-label)

## Common Patterns

### Dialog Footer
```tsx
<DialogFooter>
  <Button variant="secondary" onClick={onClose}>
    Cancel
  </Button>
  <Button onClick={onSave}>
    Save Changes
  </Button>
</DialogFooter>
```

### Form Actions
```tsx
<div className="flex gap-2">
  <Button variant="outline" onClick={onReset}>
    Reset
  </Button>
  <Button type="submit">
    Submit
  </Button>
</div>
```

### List Actions
```tsx
<div className="flex gap-2">
  <Button variant="outline" size="sm">
    Edit
  </Button>
  <Button variant="outline" size="sm">
    View
  </Button>
  <Button variant="destructive" size="sm">
    Delete
  </Button>
</div>
```

### Icon Buttons
```tsx
<Button variant="ghost" size="icon" aria-label="Close">
  <X className="h-4 w-4" />
</Button>
```

## Accessibility

1. **Always provide meaningful labels**
   ```tsx
   <Button aria-label="Delete student John Doe">
     <Trash2 />
   </Button>
   ```

2. **Loading states**
   ```tsx
   <Button disabled={isLoading}>
     {isLoading ? "Saving..." : "Save"}
   </Button>
   ```

3. **Disabled states**
   ```tsx
   <Button disabled>
     Cannot Submit
   </Button>
   ```

## Anti-Patterns

❌ **Don't:**
- Use multiple default buttons on one screen
- Mix button styles inconsistently
- Use destructive variant for non-dangerous actions
- Omit labels on icon-only buttons
- Use outline for primary actions

✅ **Do:**
- Use one primary action per section
- Follow the hierarchy consistently
- Confirm destructive actions
- Provide loading/disabled states
- Use semantic button variants

## Mobile Considerations

- Minimum touch target: 44x44px (use size="default" or larger)
- Ensure adequate spacing between buttons (gap-2 minimum)
- Stack buttons vertically on small screens when needed
- Test button text doesn't overflow on small screens

## Implementation Checklist

- [ ] Button has correct semantic variant
- [ ] Size appropriate for context
- [ ] Icon-only buttons have aria-label
- [ ] Loading states handled
- [ ] Disabled states handled
- [ ] Mobile touch targets adequate
- [ ] Follows established patterns
- [ ] Consistent with page hierarchy
