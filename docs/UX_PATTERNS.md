# UX Patterns Documentation

## Dialog vs Sheet Usage

### Dialog Component
**Use for**: Desktop-focused modals, confirmation dialogs, forms
- Centered modal overlay
- Best for: Desktop screens (≥768px)
- Examples: Confirmation dialogs, form submissions, detailed views

**Location**: `src/components/ui/dialog.tsx`

### Sheet Component  
**Use for**: Mobile-first drawers, side panels, navigation
- Slide-in from side/bottom
- Best for: Mobile screens (<768px) or side panels on desktop
- Examples: Mobile navigation, settings panels, filters

**Location**: `src/components/ui/sheet.tsx`

### Shared Behavior
Both components provide:
- ✅ ESC key to close (handled by Radix UI)
- ✅ Focus trapping (Tab cycles within modal)
- ✅ Focus return on close
- ✅ Touch-friendly close button (≥44×44px)
- ✅ Accessible ARIA labels

## Accessibility

### Keyboard Navigation
- **ESC**: Closes modal/dialog/sheet
- **Tab**: Cycles through focusable elements within modal
- **Enter/Space**: Activates buttons/links
- Focus is trapped within modal when open
- Focus returns to trigger element when closed

### Screen Reader Support
- Dialog/Sheet titles are announced when opened
- Close button has `sr-only` text: "Close"
- All interactive elements have proper ARIA labels

## Toast Configuration

### Standard Duration
- **Default**: 5000ms (5 seconds)
- **Short**: 3000ms (3 seconds) - for quick confirmations
- **Long**: 7000ms (7 seconds) - for important messages
- **Persistent**: Infinity - for messages requiring user action

### Placement
- **Default**: `bottom-right`
- Configured in: `src/lib/constants/toast-config.ts`

### Usage
```typescript
import { toast } from "sonner";
import { TOAST_DURATIONS } from "@/lib/constants/toast-config";

// Standard toast (5 seconds)
toast.success("Operation completed");

// Short toast (3 seconds)
toast.info("Quick update", { duration: TOAST_DURATIONS.short });

// Persistent toast (requires action)
toast.error("Action required", { 
  duration: TOAST_DURATIONS.persistent,
  action: { label: "Fix", onClick: () => {} }
});
```

## Pattern Components

### NavBar.Glass
Standardized glassmorphism header with backdrop blur.

```tsx
import { NavBar } from "@/components/shared/NavBar";

<NavBar scrolled={scrolled}>
  {/* Header content */}
</NavBar>
```

### EmptyState
Consistent empty states with icon, title, description, and action.

```tsx
import { EmptyState } from "@/components/shared/EmptyState";

<EmptyState
  icon={<CalendarIcon />}
  title="No items yet"
  description="Create your first item to get started"
  action={{
    label: "Create Item",
    onClick: () => handleCreate(),
  }}
/>
```

### FormPage
Standardized form layout with breadcrumbs and back button.

```tsx
import { FormPage } from "@/components/shared/FormPage";

<FormPage
  title="Edit Profile"
  description="Update your profile information"
  breadcrumbs={[
    { label: "Settings", href: "/settings" },
    { label: "Profile" },
  ]}
  backHref="/settings"
>
  {/* Form content */}
</FormPage>
```

### ActionBar
Sticky action bar for forms (mobile-optimized).

```tsx
import { ActionBar } from "@/components/shared/ActionBar";

<ActionBar sticky>
  <Button variant="outline">Cancel</Button>
  <Button>Save</Button>
</ActionBar>
```

### Wizard
Standardized wizard/stepper with progress indicator.

```tsx
import { Wizard } from "@/components/shared/Wizard";

<Wizard
  steps={steps}
  currentStep={currentStep}
  onNext={handleNext}
  onBack={handleBack}
  onSkip={handleSkip}
  showSkip={true}
>
  {/* Step content */}
</Wizard>
```

