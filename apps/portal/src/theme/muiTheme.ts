/**
 * Material UI Theme Configuration
 * Google-inspired design system with tenant branding support
 * 
 * RULES:
 * - NO hardcoded hex colors in components - use theme tokens only
 * - All colors come from this theme or tenant branding
 * - CSS variables enabled for fast theme switching
 */

import { createTheme, ThemeOptions, alpha } from '@mui/material/styles';

// ============================================================================
// GOOGLE PALETTE TOKENS (Default fallbacks when tenant branding is missing)
// ============================================================================
export const googlePalette = {
  // Primary blues
  blue: '#174EA6',
  mediumBlue: '#4285F4',
  lightBlue: '#D2E3FC',
  
  // Reds
  red: '#A50E0E',
  mediumRed: '#EA4335',
  lightRed: '#FAD2CF',
  
  // Other colors
  orange: '#E37400',
  yellow: '#FBBC04',
  lightYellow: '#FEEFC3',
  mediumGreen: '#34A853',
  lightGreen: '#CEEAD6',
  deepGreen: '#0D652D',
  
  // Neutrals
  grey: '#9AA0A6',
  lightGrey: '#F1F3F4',
  black: '#202124',
  white: '#FFFFFF',
} as const;

// ============================================================================
// THIRD-PARTY BRAND COLORS (Use these tokens instead of hardcoding)
// ============================================================================
export const brandColors = {
  microsoft: '#00A4EF',
  facebook: '#1877F2',
  google: '#4285F4',
  apple: '#000000',
  github: '#24292E',
} as const;

// ============================================================================
// CHART PALETTE (For data visualization - plan tiers, analytics, etc.)
// ============================================================================
export const chartPalette = {
  free: '#94a3b8',
  basic: '#3b82f6', 
  pro: '#8b5cf6',
  enterprise: '#f59e0b',
  default: '#6b7280',
  // Print-friendly colors
  printBackground: '#f9f9f9',
  printHeaderBg: '#f2f2f2',
} as const;

// ============================================================================
// TYPOGRAPHY SYSTEM (Google-like)
// ============================================================================
const typography: ThemeOptions['typography'] = {
  fontFamily: '"Roboto", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  h1: {
    fontSize: '2.5rem',
    fontWeight: 400,
    letterSpacing: '-0.01562em',
    lineHeight: 1.2,
  },
  h2: {
    fontSize: '2rem',
    fontWeight: 400,
    letterSpacing: '-0.00833em',
    lineHeight: 1.3,
  },
  h3: {
    fontSize: '1.75rem',
    fontWeight: 500,
    letterSpacing: '0em',
    lineHeight: 1.35,
  },
  h4: {
    fontSize: '1.5rem',
    fontWeight: 500,
    letterSpacing: '0.00735em',
    lineHeight: 1.4,
  },
  h5: {
    fontSize: '1.25rem',
    fontWeight: 500,
    letterSpacing: '0em',
    lineHeight: 1.5,
  },
  h6: {
    fontSize: '1rem',
    fontWeight: 500,
    letterSpacing: '0.0075em',
    lineHeight: 1.6,
  },
  subtitle1: {
    fontSize: '1rem',
    fontWeight: 400,
    letterSpacing: '0.00938em',
    lineHeight: 1.75,
  },
  subtitle2: {
    fontSize: '0.875rem',
    fontWeight: 500,
    letterSpacing: '0.00714em',
    lineHeight: 1.57,
  },
  body1: {
    fontSize: '1rem',
    fontWeight: 400,
    letterSpacing: '0.00938em',
    lineHeight: 1.5,
  },
  body2: {
    fontSize: '0.875rem',
    fontWeight: 400,
    letterSpacing: '0.01071em',
    lineHeight: 1.43,
  },
  caption: {
    fontSize: '0.75rem',
    fontWeight: 400,
    letterSpacing: '0.03333em',
    lineHeight: 1.66,
  },
  overline: {
    fontSize: '0.625rem',
    fontWeight: 500,
    letterSpacing: '0.08333em',
    lineHeight: 2.66,
    textTransform: 'uppercase',
  },
  button: {
    fontSize: '0.875rem',
    fontWeight: 500,
    letterSpacing: '0.02857em',
    textTransform: 'none', // Google style - no uppercase buttons
  },
};

// ============================================================================
// COMPONENT OVERRIDES (Google-like styling)
// ============================================================================
const getComponentOverrides = (mode: 'light' | 'dark'): ThemeOptions['components'] => ({
  MuiCssBaseline: {
    styleOverrides: {
      body: {
        scrollbarColor: mode === 'dark' 
          ? `${alpha(googlePalette.grey, 0.3)} transparent`
          : `${alpha(googlePalette.grey, 0.3)} transparent`,
        '&::-webkit-scrollbar': {
          width: 8,
          height: 8,
        },
        '&::-webkit-scrollbar-thumb': {
          backgroundColor: alpha(googlePalette.grey, 0.3),
          borderRadius: 4,
        },
        '&::-webkit-scrollbar-track': {
          backgroundColor: 'transparent',
        },
      },
    },
  },
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 20,
        textTransform: 'none',
        fontWeight: 500,
        boxShadow: 'none',
        '&:hover': {
          boxShadow: 'none',
        },
      },
      contained: {
        '&:hover': {
          boxShadow: '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
        },
      },
      outlined: {
        borderWidth: 1,
        '&:hover': {
          borderWidth: 1,
          backgroundColor: mode === 'dark' 
            ? alpha(googlePalette.mediumBlue, 0.08)
            : alpha(googlePalette.mediumBlue, 0.04),
        },
      },
    },
    defaultProps: {
      disableElevation: true,
    },
  },
  MuiIconButton: {
    styleOverrides: {
      root: {
        borderRadius: '50%',
        '&:hover': {
          backgroundColor: mode === 'dark'
            ? alpha(googlePalette.white, 0.08)
            : alpha(googlePalette.black, 0.04),
        },
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: {
        borderRadius: 8,
        boxShadow: mode === 'dark'
          ? '0 1px 2px 0 rgba(0,0,0,0.3), 0 2px 6px 2px rgba(0,0,0,0.15)'
          : '0 1px 2px 0 rgba(60,64,67,0.3), 0 2px 6px 2px rgba(60,64,67,0.15)',
      },
    },
  },
  MuiPaper: {
    styleOverrides: {
      rounded: {
        borderRadius: 8,
      },
      elevation1: {
        boxShadow: mode === 'dark'
          ? '0 1px 2px 0 rgba(0,0,0,0.3), 0 1px 3px 1px rgba(0,0,0,0.15)'
          : '0 1px 2px 0 rgba(60,64,67,0.3), 0 1px 3px 1px rgba(60,64,67,0.15)',
      },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 4,
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: mode === 'dark' ? googlePalette.grey : googlePalette.grey,
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: 2,
          },
        },
      },
    },
    defaultProps: {
      variant: 'outlined',
      size: 'small',
    },
  },
  MuiSelect: {
    defaultProps: {
      variant: 'outlined',
      size: 'small',
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        borderRadius: 16,
        fontWeight: 500,
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: {
        borderRadius: 8,
      },
    },
  },
  MuiDrawer: {
    styleOverrides: {
      paper: {
        borderRight: 'none',
        boxShadow: mode === 'dark'
          ? '0 0 0 1px rgba(255,255,255,0.05)'
          : '0 0 0 1px rgba(0,0,0,0.05)',
      },
    },
  },
  MuiAppBar: {
    styleOverrides: {
      root: {
        boxShadow: 'none',
        borderBottom: `1px solid ${mode === 'dark' ? alpha(googlePalette.white, 0.12) : alpha(googlePalette.black, 0.12)}`,
      },
    },
    defaultProps: {
      elevation: 0,
    },
  },
  MuiTab: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 500,
        minHeight: 48,
      },
    },
  },
  MuiTabs: {
    styleOverrides: {
      indicator: {
        height: 3,
        borderRadius: '3px 3px 0 0',
      },
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: {
        borderColor: mode === 'dark' 
          ? alpha(googlePalette.white, 0.12) 
          : alpha(googlePalette.black, 0.12),
      },
      head: {
        fontWeight: 500,
        backgroundColor: mode === 'dark'
          ? alpha(googlePalette.white, 0.05)
          : googlePalette.lightGrey,
      },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        borderRadius: 4,
        fontSize: '0.75rem',
        fontWeight: 500,
      },
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: 4,
      },
      standardSuccess: {
        backgroundColor: alpha(googlePalette.mediumGreen, 0.12),
        color: mode === 'dark' ? googlePalette.lightGreen : googlePalette.deepGreen,
      },
      standardError: {
        backgroundColor: alpha(googlePalette.mediumRed, 0.12),
        color: mode === 'dark' ? googlePalette.lightRed : googlePalette.red,
      },
      standardWarning: {
        backgroundColor: alpha(googlePalette.yellow, 0.12),
        color: mode === 'dark' ? googlePalette.lightYellow : googlePalette.orange,
      },
      standardInfo: {
        backgroundColor: alpha(googlePalette.mediumBlue, 0.12),
        color: mode === 'dark' ? googlePalette.lightBlue : googlePalette.blue,
      },
    },
  },
  MuiLinearProgress: {
    styleOverrides: {
      root: {
        borderRadius: 4,
        height: 4,
      },
    },
  },
  MuiSkeleton: {
    styleOverrides: {
      root: {
        borderRadius: 4,
      },
    },
  },
  MuiAvatar: {
    styleOverrides: {
      root: {
        fontSize: '1rem',
        fontWeight: 500,
      },
    },
  },
  MuiListItemButton: {
    styleOverrides: {
      root: {
        borderRadius: 20,
        margin: '2px 8px',
        paddingLeft: 16,
        paddingRight: 16,
        '&.Mui-selected': {
          backgroundColor: mode === 'dark'
            ? alpha(googlePalette.mediumBlue, 0.16)
            : alpha(googlePalette.mediumBlue, 0.12),
          '&:hover': {
            backgroundColor: mode === 'dark'
              ? alpha(googlePalette.mediumBlue, 0.24)
              : alpha(googlePalette.mediumBlue, 0.16),
          },
        },
      },
    },
  },
  MuiMenu: {
    styleOverrides: {
      paper: {
        borderRadius: 8,
        boxShadow: mode === 'dark'
          ? '0 1px 2px 0 rgba(0,0,0,0.3), 0 2px 6px 2px rgba(0,0,0,0.15)'
          : '0 1px 2px 0 rgba(60,64,67,0.3), 0 2px 6px 2px rgba(60,64,67,0.15)',
      },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        borderRadius: 4,
        margin: '2px 8px',
        paddingLeft: 12,
        paddingRight: 12,
      },
    },
  },
});

// ============================================================================
// LIGHT THEME
// ============================================================================
const lightPalette: ThemeOptions['palette'] = {
  mode: 'light',
  primary: {
    main: googlePalette.mediumBlue,
    light: googlePalette.lightBlue,
    dark: googlePalette.blue,
    contrastText: googlePalette.white,
  },
  secondary: {
    main: googlePalette.mediumGreen,
    light: googlePalette.lightGreen,
    dark: googlePalette.deepGreen,
    contrastText: googlePalette.white,
  },
  error: {
    main: googlePalette.mediumRed,
    light: googlePalette.lightRed,
    dark: googlePalette.red,
    contrastText: googlePalette.white,
  },
  warning: {
    main: googlePalette.yellow,
    light: googlePalette.lightYellow,
    dark: googlePalette.orange,
    contrastText: googlePalette.black,
  },
  info: {
    main: googlePalette.mediumBlue,
    light: googlePalette.lightBlue,
    dark: googlePalette.blue,
    contrastText: googlePalette.white,
  },
  success: {
    main: googlePalette.mediumGreen,
    light: googlePalette.lightGreen,
    dark: googlePalette.deepGreen,
    contrastText: googlePalette.white,
  },
  grey: {
    50: '#FAFAFA',
    100: googlePalette.lightGrey,
    200: '#EEEEEE',
    300: '#E0E0E0',
    400: '#BDBDBD',
    500: googlePalette.grey,
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: googlePalette.black,
  },
  background: {
    default: '#F8F9FA',
    paper: googlePalette.white,
  },
  text: {
    primary: googlePalette.black,
    secondary: '#5F6368',
    disabled: alpha(googlePalette.black, 0.38),
  },
  divider: alpha(googlePalette.black, 0.12),
  action: {
    active: alpha(googlePalette.black, 0.54),
    hover: alpha(googlePalette.black, 0.04),
    selected: alpha(googlePalette.black, 0.08),
    disabled: alpha(googlePalette.black, 0.26),
    disabledBackground: alpha(googlePalette.black, 0.12),
  },
};

// ============================================================================
// DARK THEME
// ============================================================================
const darkPalette: ThemeOptions['palette'] = {
  mode: 'dark',
  primary: {
    main: googlePalette.mediumBlue,
    light: googlePalette.lightBlue,
    dark: googlePalette.blue,
    contrastText: googlePalette.white,
  },
  secondary: {
    main: googlePalette.mediumGreen,
    light: googlePalette.lightGreen,
    dark: googlePalette.deepGreen,
    contrastText: googlePalette.white,
  },
  error: {
    main: googlePalette.mediumRed,
    light: googlePalette.lightRed,
    dark: googlePalette.red,
    contrastText: googlePalette.white,
  },
  warning: {
    main: googlePalette.yellow,
    light: googlePalette.lightYellow,
    dark: googlePalette.orange,
    contrastText: googlePalette.black,
  },
  info: {
    main: googlePalette.mediumBlue,
    light: googlePalette.lightBlue,
    dark: googlePalette.blue,
    contrastText: googlePalette.white,
  },
  success: {
    main: googlePalette.mediumGreen,
    light: googlePalette.lightGreen,
    dark: googlePalette.deepGreen,
    contrastText: googlePalette.white,
  },
  grey: {
    50: '#FAFAFA',
    100: googlePalette.lightGrey,
    200: '#EEEEEE',
    300: '#E0E0E0',
    400: '#BDBDBD',
    500: googlePalette.grey,
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: googlePalette.black,
  },
  background: {
    default: googlePalette.black, // #202124
    paper: '#292A2D',
  },
  text: {
    primary: '#E8EAED',
    secondary: '#9AA0A6',
    disabled: alpha(googlePalette.white, 0.38),
  },
  divider: alpha(googlePalette.white, 0.12),
  action: {
    active: alpha(googlePalette.white, 0.54),
    hover: alpha(googlePalette.white, 0.08),
    selected: alpha(googlePalette.white, 0.16),
    disabled: alpha(googlePalette.white, 0.26),
    disabledBackground: alpha(googlePalette.white, 0.12),
  },
};

// ============================================================================
// THEME FACTORY
// ============================================================================
export interface TenantBranding {
  primaryColor?: string;
  secondaryColor?: string;
  logo?: string;
}

/**
 * Creates an MUI theme with Google-inspired design
 * @param mode - 'light' or 'dark'
 * @param tenantBranding - Optional tenant branding overrides
 */
export const createAppTheme = (
  mode: 'light' | 'dark' = 'light',
  tenantBranding?: TenantBranding
) => {
  const basePalette = mode === 'light' ? lightPalette : darkPalette;
  
  // Apply tenant branding overrides if provided
  const palette: ThemeOptions['palette'] = {
    ...basePalette,
    ...(tenantBranding?.primaryColor && {
      primary: {
        ...basePalette.primary,
        main: tenantBranding.primaryColor,
      },
    }),
    ...(tenantBranding?.secondaryColor && {
      secondary: {
        ...basePalette.secondary,
        main: tenantBranding.secondaryColor,
      },
    }),
  };

  return createTheme({
    cssVariables: true, // Enable CSS variables for fast theme switching
    palette,
    typography,
    shape: {
      borderRadius: 4,
    },
    spacing: 8,
    components: getComponentOverrides(mode),
  });
};

// Default themes
export const lightTheme = createAppTheme('light');
export const darkTheme = createAppTheme('dark');

// Alias for App.tsx compatibility
export const muiTheme = lightTheme;

export default lightTheme;
