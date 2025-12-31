# BrightPath UI Migration: Chakra UI → Material UI

This document describes the UI migration from Chakra UI to Material UI (MUI) with a Google-inspired design system.

## What Changed

### Dependencies
**Added:**
- `@mui/material` - Core MUI components
- `@mui/icons-material` - Material icons
- `@mui/x-data-grid` - Data tables
- `notistack` - Toast notifications

**To Remove (after full migration):**
- `@chakra-ui/react`
- `lucide-react` 
- `sonner`
- Radix UI primitives (when no longer used)

### Theme Location
- **MUI Theme:** `src/theme/muiTheme.ts`
- **Theme Provider:** `src/components/providers/MuiThemeProvider.tsx`

## Design Rules

### 🚫 NO Hardcoded Colors in Components

```tsx
// ❌ DON'T DO THIS
<Box sx={{ backgroundColor: '#4285F4' }}>

// ✅ DO THIS - use theme tokens
<Box sx={{ backgroundColor: 'primary.main' }}>
<Box sx={{ backgroundColor: (theme) => theme.palette.primary.main }}>
```

### ✅ Always Use Theme Tokens

| Need | Use |
|------|-----|
| Primary action | `primary.main` |
| Secondary action | `secondary.main` |
| Error state | `error.main` |
| Success state | `success.main` |
| Warning state | `warning.main` |
| Text | `text.primary`, `text.secondary` |
| Background | `background.default`, `background.paper` |

### ✅ Use MUI Components

```tsx
// Import from MUI
import { Button, TextField, Card } from '@mui/material';

// Or from our wrappers (for backward compatibility)
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
```

## Adding New Components/Pages

### 1. Use MUI components directly
```tsx
import { Box, Typography, Stack, Button } from '@mui/material';

function MyPage() {
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Page Title
      </Typography>
      <Stack spacing={2}>
        <Button variant="contained">Primary Action</Button>
      </Stack>
    </Box>
  );
}
```

### 2. Use theme-aware styling
```tsx
import { useTheme } from '@mui/material/styles';

function MyComponent() {
  const theme = useTheme();
  
  return (
    <Box sx={{ 
      backgroundColor: theme.palette.background.paper,
      color: theme.palette.text.primary,
    }}>
      Content
    </Box>
  );
}
```

### 3. Use sx prop (preferred over styled())
```tsx
<Card sx={{ 
  p: 2, 
  mb: 2,
  '&:hover': { boxShadow: 4 }
}}>
```

## Toast/Notifications

```tsx
import { toast } from '@/components/ui/sonner';

// Usage
toast.success('Operation completed');
toast.error('Something went wrong');
toast.info('Info message');
toast.warning('Warning message');

// With promise
toast.promise(saveData(), {
  loading: 'Saving...',
  success: 'Saved!',
  error: 'Failed to save'
});
```

## Dark Mode

Dark mode is handled automatically by `MuiThemeProvider`:
- Uses `#202124` as base dark background (Google style)
- Respects user's system preference
- Toggle available in settings

## Google Palette Reference

| Token | Hex | Usage |
|-------|-----|-------|
| Blue | `#174EA6` | Primary dark |
| Medium Blue | `#4285F4` | Primary main |
| Light Blue | `#D2E3FC` | Primary light |
| Medium Red | `#EA4335` | Error main |
| Medium Green | `#34A853` | Success main |
| Yellow | `#FBBC04` | Warning main |
| Grey | `#9AA0A6` | Muted text |
| Black | `#202124` | Dark background |

## Brand Colors (Third-Party)

Use `brandColors` from theme for social login icons:

```tsx
import { brandColors } from '@/theme/muiTheme';

<FaMicrosoft style={{ color: brandColors.microsoft }} />
<FaFacebook style={{ color: brandColors.facebook }} />
```

| Token | Hex | Usage |
|-------|-----|-------|
| microsoft | `#00A4EF` | Microsoft icons |
| facebook | `#1877F2` | Facebook icons |
| google | `#4285F4` | Google icons |
| apple | `#000000` | Apple icons |
| github | `#24292E` | GitHub icons |

## Chart Palette (Data Visualization)

Use `chartPalette` from theme for charts and graphs:

```tsx
import { chartPalette } from '@/theme/muiTheme';

const PLAN_COLORS = {
  free: chartPalette.free,
  pro: chartPalette.pro,
};
```

| Token | Hex | Usage |
|-------|-----|-------|
| free | `#94a3b8` | Free tier |
| basic | `#3b82f6` | Basic tier |
| pro | `#8b5cf6` | Pro tier |
| enterprise | `#f59e0b` | Enterprise tier |
| default | `#6b7280` | Fallback color |

## Migrated Components

| Old | New MUI-based |
|-----|---------------|
| Chakra Button | MUI Button |
| Radix Dialog | MUI Dialog |
| Radix Tabs | MUI Tabs |
| Radix Select | MUI Select |
| Radix Checkbox | MUI Checkbox |
| Radix Switch | MUI Switch |
| Radix Tooltip | MUI Tooltip |
| Radix Accordion | MUI Accordion |
| Radix RadioGroup | MUI RadioGroup |
| Sonner toast | Notistack |
| Lucide icons | @mui/icons-material |
