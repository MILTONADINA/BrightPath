/**
 * Feature 40 Playwright harness entry (TEST ONLY; see ux-harness.html).
 * Mounts one scenario inside the portal MUI v7 theme with a skip link, one
 * h1 and a main landmark, and exposes the pure audit module as
 * `window.__uxAudit` so specs run the same detectors the Vitest rows use.
 */
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createAppTheme } from '@/theme/muiTheme';
import { UxHarness } from './UxHarness';

const name = new URLSearchParams(window.location.search).get('scenario') ?? 'clean';
const rootEl = document.getElementById('ux-harness-root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ThemeProvider theme={createAppTheme('light', undefined, 'ltr')}>
        <CssBaseline />
        <UxHarness name={name} />
      </ThemeProvider>
    </StrictMode>,
  );
}
