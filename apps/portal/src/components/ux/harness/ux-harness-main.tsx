/**
 * Feature 40 Playwright harness entry (TEST ONLY; see ux-harness.html).
 * Mounts one scenario inside the portal MUI v7 theme with a skip link, one
 * h1 and a main landmark, and exposes the pure audit module as
 * `window.__uxAudit` so specs run the same detectors the Vitest rows use.
 */
import Box from '@mui/material/Box';
import CssBaseline from '@mui/material/CssBaseline';
import Typography from '@mui/material/Typography';
import { ThemeProvider } from '@mui/material/styles';
import { StrictMode, useEffect, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import * as audit from '@/lib/ux/ux-a11y-audit';
import { createAppTheme } from '@/theme/muiTheme';
import {
  DefectChartOnly,
  DefectFocusLost,
  DefectGestureOnly,
  DefectHoverOnly,
  DefectUndersizedTarget,
} from './ux-harness-defects';
import {
  AttendanceGateScenario,
  CacheBoundaryScenario,
  CleanJourney,
  EffectConfirmationJourney,
  LearnerTable,
  OutcomeClaimScenario,
  OutcomeUnknownJourney,
  ReleaseGateScenario,
} from './ux-harness-journeys';

const UX_HARNESS_SCENARIOS: Record<string, { title: string; component: ComponentType }> = {
  clean: { title: 'Critical journey (clean)', component: CleanJourney },
  'defect-focus-lost': { title: 'Seeded defect: focus lost', component: DefectFocusLost },
  'defect-chart-only': { title: 'Seeded defect: chart-only meaning', component: DefectChartOnly },
  'defect-gesture-only': { title: 'Seeded defect: gesture-only action', component: DefectGestureOnly },
  'defect-undersized-target': { title: 'Seeded defect: undersized target', component: DefectUndersizedTarget },
  'defect-hover-only': { title: 'Seeded defect: hover-only action', component: DefectHoverOnly },
  'effect-confirmation': { title: 'Confirm a high-impact effect', component: EffectConfirmationJourney },
  'outcome-unknown': { title: 'Payment status', component: OutcomeUnknownJourney },
  'responsive-table': { title: 'Class register', component: LearnerTable },
  'release-gate': { title: 'Release evidence', component: ReleaseGateScenario },
  'outcome-claim': { title: 'Outcome claim', component: OutcomeClaimScenario },
  'attendance-gate': { title: 'Attendance usability evidence', component: AttendanceGateScenario },
  'cache-boundary': { title: 'Shared device', component: CacheBoundaryScenario },
};

declare global {
  interface Window {
    __uxAudit?: typeof audit;
    __uxHarnessReady?: string;
  }
}

function Harness({ name }: { name: string }) {
  const entry = UX_HARNESS_SCENARIOS[name];
  useEffect(() => {
    window.__uxAudit = audit;
    window.__uxHarnessReady = name;
  }, [name]);
  const Scenario = entry?.component;
  return (
    <>
      <Box
        component="a"
        href="#ux-main"
        sx={{
          position: 'absolute',
          left: 8,
          top: -64,
          minHeight: 48,
          minWidth: 48,
          px: 2,
          display: 'inline-flex',
          alignItems: 'center',
          bgcolor: 'background.paper',
          '&:focus': { top: 8 },
        }}
      >
        Skip to main content
      </Box>
      <Box component="main" id="ux-main" tabIndex={-1} sx={{ p: { xs: 2, md: 4 }, display: 'grid', gap: 3, minWidth: 0, gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <Typography variant="h4" component="h1">
          {entry ? entry.title : 'Unknown scenario'}
        </Typography>
        {Scenario ? <Scenario /> : <Typography>No scenario named {name}.</Typography>}
      </Box>
    </>
  );
}

const name = new URLSearchParams(window.location.search).get('scenario') ?? 'clean';
const rootEl = document.getElementById('ux-harness-root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ThemeProvider theme={createAppTheme('light', undefined, 'ltr')}>
        <CssBaseline />
        <Harness name={name} />
      </ThemeProvider>
    </StrictMode>,
  );
}
