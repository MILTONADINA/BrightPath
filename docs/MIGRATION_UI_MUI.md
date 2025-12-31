# UI Migration to Material UI (MUI)

This document describes the UI component migration from mixed libraries (Chakra UI, Radix UI, shadcn/ui) to Material UI as the single source of truth.

## Overview

| Before | After |
|--------|-------|
| Chakra UI | ❌ Removed (85 packages) |
| Radix UI | ❌ Removed |
| lucide-react | ❌ Removed (353+ files migrated) |
| **Material UI** | ✅ Single source of truth |

## Theme Architecture

### Location
All theme configuration lives in `src/theme/`:

| File | Purpose |
|------|---------|
| `muiTheme.ts` | Theme factory, palette tokens, component overrides |
| `motion.ts` | Animation utilities and transitions |

### CSS Variables
Theme uses `cssVariables: true` for fast light/dark mode switching:

```typescript
createTheme({
  cssVariables: true, // Tokens become CSS variables
  palette,
  typography,
  // ...
});
```

### Google Palette (Default Tokens)
These are used when tenant branding is not available:

```typescript
const googlePalette = {
  blue: '#174EA6',
  mediumBlue: '#4285F4',
  lightBlue: '#D2E3FC',
  red: '#A50E0E',
  mediumRed: '#EA4335',
  lightRed: '#FAD2CF',
  orange: '#E37400',
  yellow: '#FBBC04',
  lightYellow: '#FEEFC3',
  mediumGreen: '#34A853',
  lightGreen: '#CEEAD6',
  deepGreen: '#0D652D',
  grey: '#9AA0A6',
  lightGrey: '#F1F3F4',
  black: '#202124',
  white: '#FFFFFF',
};
```

## Tenant Branding

The theme factory accepts tenant branding overrides:

```typescript
interface TenantBranding {
  primaryColor?: string;
  secondaryColor?: string;
  logo?: string;
}

// Usage
const theme = createAppTheme('light', {
  primaryColor: '#1976d2',
  secondaryColor: '#dc004e',
});
```

## Dark Mode

- Toggle in profile menu (top-right)
- Uses `useTheme` hook from `@/components/theme-provider`
- Persisted in localStorage
- Dark mode uses `#202124` as base background

## Rules for Components

### ❌ DON'T: Hardcode colors
```tsx
// Bad - hardcoded hex
<Box sx={{ bgcolor: '#4285F4' }}>...</Box>
<div className="bg-[#4285F4]">...</div>
```

### ✅ DO: Use theme tokens
```tsx
// Good - semantic palette
<Box sx={{ bgcolor: 'primary.main' }}>...</Box>
<Box sx={{ color: 'text.secondary' }}>...</Box>
<Box sx={{ borderColor: 'divider' }}>...</Box>
```

### Theme Access
```tsx
import { useTheme } from '@mui/material/styles';

function MyComponent() {
  const theme = useTheme();
  return <Box sx={{ color: theme.palette.primary.main }}>...</Box>;
}
```

## Component Mapping

### Layout
| Component | Import |
|-----------|--------|
| AppBar | `@mui/material/AppBar` |
| Drawer | `@mui/material/Drawer` |
| Container | `@mui/material/Container` |
| Box | `@mui/material/Box` |
| Stack | `@mui/material/Stack` |

### Form Components
| Component | File |
|-----------|------|
| Button | `@/components/ui/button` |
| Input | `@/components/ui/input` |
| Select | `@/components/ui/select` |
| Checkbox | `@mui/material/Checkbox` |
| Switch | `@mui/material/Switch` |
| TextField | `@mui/material/TextField` |

### Feedback
| Component | File |
|-----------|------|
| Dialog | `@/components/ui/dialog` |
| Toast | Uses `notistack` via theme provider |
| Alert | `@/components/ui/alert` |
| Progress | `@/components/ui/progress` |
| Skeleton | `@/components/ui/skeleton` |

### Data Display
| Component | File |
|-----------|------|
| Table | `@/components/ui/table` |
| Card | `@/components/ui/card` |
| Badge | `@/components/ui/badge` |
| Avatar | `@/components/ui/avatar` |
| Chip | `@mui/material/Chip` |

## Icons

All icons from `@mui/icons-material`:

```typescript
import DashboardIcon from '@mui/icons-material/Dashboard';
import PersonIcon from '@mui/icons-material/Person';
import SettingsIcon from '@mui/icons-material/Settings';
```

### Standard Sizes
- Small: 20px
- Medium: 24px (default)
- Large: 32px

## Motion & Transitions

Use utilities from `src/theme/motion.ts`:

```typescript
import { animations, transitions } from '@/theme/motion';

// Apply via sx prop
<Box sx={animations.fadeIn}>...</Box>
<Box sx={transitions.default}>...</Box>
```

### Available Animations
- `fadeIn`, `fadeOut`
- `slideInUp`, `slideInDown`
- `scaleIn`
- `pulse`, `spin`

### Reduced Motion
```typescript
import { reducedMotion } from '@/theme/motion';

<Box sx={reducedMotion}>Respects user preferences</Box>
```

## Accessibility

### Skip to Content
Already integrated in `RoleBasedLayout.tsx`:
```tsx
<SkipToContent />
```

### Utility Styles
From `src/components/accessibility/SkipLink.tsx`:

```typescript
import { 
  focusVisibleStyles,
  srOnly,
  minTouchTarget,
  highContrastStyles 
} from '@/components/accessibility/SkipLink';
```

## Adding New Components

1. **Use MUI components** as base (Button, TextField, Card, etc.)
2. **Use theme tokens** for colors (`theme.palette.*`)
3. **NO hardcoded hex** values in component code
4. **Add to `@/components/ui/`** if creating a custom wrapper
5. **Document in this file** if it's a shared component

## Removed Dependencies

These packages have been removed:
- `@chakra-ui/react`
- `@radix-ui/*`
- `lucide-react`
- `class-variance-authority`
- `framer-motion`

**Do not re-add these packages.**
