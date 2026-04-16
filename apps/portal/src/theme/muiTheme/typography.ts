/**
 * Typography System (Google-like)
 */

import { ThemeOptions } from '@mui/material/styles';

export const typography: ThemeOptions['typography'] = {
  fontFamily: '"Roboto", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  h1: { fontSize: '2.5rem', fontWeight: 400, letterSpacing: '-0.01562em', lineHeight: 1.2 },
  h2: { fontSize: '2rem', fontWeight: 400, letterSpacing: '-0.00833em', lineHeight: 1.3 },
  h3: { fontSize: '1.75rem', fontWeight: 500, letterSpacing: '0em', lineHeight: 1.35 },
  h4: { fontSize: '1.5rem', fontWeight: 500, letterSpacing: '0.00735em', lineHeight: 1.4 },
  h5: { fontSize: '1.25rem', fontWeight: 500, letterSpacing: '0em', lineHeight: 1.5 },
  h6: { fontSize: '1rem', fontWeight: 500, letterSpacing: '0.0075em', lineHeight: 1.6 },
  subtitle1: { fontSize: '1rem', fontWeight: 400, letterSpacing: '0.00938em', lineHeight: 1.75 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 500, letterSpacing: '0.00714em', lineHeight: 1.57 },
  body1: { fontSize: '1rem', fontWeight: 400, letterSpacing: '0.00938em', lineHeight: 1.5 },
  body2: { fontSize: '0.875rem', fontWeight: 400, letterSpacing: '0.01071em', lineHeight: 1.43 },
  caption: { fontSize: '0.75rem', fontWeight: 400, letterSpacing: '0.03333em', lineHeight: 1.66 },
  overline: { fontSize: '0.625rem', fontWeight: 500, letterSpacing: '0.08333em', lineHeight: 2.66, textTransform: 'uppercase' },
  button: { fontSize: '0.875rem', fontWeight: 600, letterSpacing: '0.02857em', textTransform: 'none' },
};
