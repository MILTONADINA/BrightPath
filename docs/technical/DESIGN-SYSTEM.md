# Design System

## Component Library

BrightPath uses **shadcn/ui** as its component library, built on Radix UI primitives.

## Styling

### Tailwind CSS
- **Utility-First** - Use Tailwind utility classes
- **Custom Theme** - Semantic color tokens
- **Responsive** - Mobile-first breakpoints

### Color System

```css
/* Semantic tokens */
--primary
--secondary
--accent
--muted
--destructive
--background
--foreground
```

### Typography

- **Font Family** - System fonts (sans-serif)
- **Font Sizes** - Responsive scale
- **Line Heights** - Optimized for readability

## Components

### Base Components (shadcn/ui)
- Button
- Input
- Card
- Dialog
- Dropdown
- Table
- Form
- Toast

### Custom Components
- StudentCard
- FeeInvoice
- AttendanceGrid
- GradeEntry
- PaymentMethodSelector

## Spacing

- **Consistent Scale** - 4px base unit
- **Responsive** - Scales with screen size
- **Semantic** - Use spacing tokens

## Icons

- **Lucide React** - Primary icon library
- **Consistent Size** - Standard icon sizes
- **Accessible** - Icons have labels when needed

## Responsive Design

### Breakpoints
- **Mobile:** < 640px
- **Tablet:** 640px - 1024px
- **Desktop:** > 1024px

### Mobile Optimizations
- Touch-friendly targets
- Simplified navigation
- Optimized forms
- Reduced animations

For UX guidelines, see [UX-GUIDELINES.md](UX-GUIDELINES.md).

