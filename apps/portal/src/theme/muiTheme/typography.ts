/**
 * Typography System
 *
 * An editorial pairing layered on the monochrome design language:
 *  - Display (h1–h3): "Fraunces" — a warm, high-contrast variable serif that
 *    gives BrightPath an intelligent, editorial, trustworthy voice. Restricted
 *    to the largest headings so the web-font payload stays light on the
 *    low-bandwidth networks much of our audience is on.
 *  - Body & UI (everything else): "Hanken Grotesk" — a friendly, highly legible
 *    grotesque with full Latin-Extended coverage (English + French accents) that
 *    stays crisp at small sizes inside dense data tables and forms.
 *
 * FIRST_SCHOOL_PORTAL_V1 uses the system-font fallback stacks below. Named
 * faces may be used if installed on the device; no font stylesheet or bytes
 * are downloaded. Local font assets need reviewed licensing/profile approval.
 */

import { ThemeOptions } from '@mui/material/styles';

const display = '"Fraunces", Georgia, "Times New Roman", serif';
const sans =
  '"Hanken Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export const typography: ThemeOptions['typography'] = {
  fontFamily: sans,
  h1: { fontFamily: display, fontSize: '2.75rem', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.12 },
  h2: { fontFamily: display, fontSize: '2.125rem', fontWeight: 600, letterSpacing: '-0.018em', lineHeight: 1.2 },
  h3: { fontFamily: display, fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.014em', lineHeight: 1.28 },
  h4: { fontFamily: sans, fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.011em', lineHeight: 1.33 },
  h5: { fontFamily: sans, fontSize: '1.25rem', fontWeight: 600, letterSpacing: '-0.006em', lineHeight: 1.4 },
  h6: { fontFamily: sans, fontSize: '1.0625rem', fontWeight: 600, letterSpacing: '-0.003em', lineHeight: 1.5 },
  subtitle1: { fontSize: '1rem', fontWeight: 500, letterSpacing: '0em', lineHeight: 1.6 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, letterSpacing: '0em', lineHeight: 1.57 },
  body1: { fontSize: '1rem', fontWeight: 400, letterSpacing: '0em', lineHeight: 1.6 },
  body2: { fontSize: '0.875rem', fontWeight: 400, letterSpacing: '0em', lineHeight: 1.55 },
  caption: { fontSize: '0.75rem', fontWeight: 400, letterSpacing: '0.01em', lineHeight: 1.5 },
  overline: { fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.12em', lineHeight: 2.5, textTransform: 'uppercase' },
  button: { fontFamily: sans, fontSize: '0.875rem', fontWeight: 600, letterSpacing: '0.01em', textTransform: 'none' },
};
