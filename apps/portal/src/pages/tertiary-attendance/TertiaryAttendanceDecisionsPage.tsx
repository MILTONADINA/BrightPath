/**
 * Feature 86 staff shell at /portal/tertiary/attendance/decisions.
 * Mounts every Feature 86 staff screen as a tab. The decision panels live in
 * ./decisions; casework panels (notices, excuses, exceptions and appeals,
 * engagement) are lazy-loaded from ./casework. Every operation is authorised
 * by the backend; this page is presentation only and online-only.
 */
import { lazy, Suspense, useEffect, useState, type ComponentType, type SyntheticEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import CloudOff from '@mui/icons-material/CloudOff';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { AttendanceSummaryPanel } from './decisions/AttendanceSummaryPanel';
import { DecisionContextForm } from './decisions/DecisionContextForm';
import { EligibilityDecisionForm } from './decisions/EligibilityDecisionForm';
import { ExamEligibilityPanel } from './decisions/ExamEligibilityPanel';
import { LatePolicyPanel } from './decisions/LatePolicyPanel';
import { PanelSkeleton } from './decisions/TertiaryPanelStates';
import {
  useTertiaryDecisionContext,
  type TertiaryDecisionContext,
} from './decisions/decision-context';

type CaseworkModule = typeof import('@/pages/tertiary-attendance/casework');
type CaseworkPanelName = 'NoticesPanel' | 'ExcusesPanel' | 'ExceptionsAppealsPanel' | 'EngagementPanel';

function caseworkPanel(name: CaseworkPanelName) {
  return lazy(async () => {
    const mod: CaseworkModule = await import('@/pages/tertiary-attendance/casework');
    return { default: mod[name] as ComponentType };
  });
}

const NoticesPanel = caseworkPanel('NoticesPanel');
const ExcusesPanel = caseworkPanel('ExcusesPanel');
const ExceptionsAppealsPanel = caseworkPanel('ExceptionsAppealsPanel');
const EngagementPanel = caseworkPanel('EngagementPanel');

interface TabDef {
  key: string;
  label: string;
  render: (context: TertiaryDecisionContext) => JSX.Element;
}

export const TERTIARY_DECISION_TABS: TabDef[] = [
  { key: 'summary', label: 'Summary', render: (c) => <AttendanceSummaryPanel context={c} /> },
  { key: 'decisions', label: 'Decisions', render: (c) => <EligibilityDecisionForm context={c} /> },
  { key: 'late-policy', label: 'Late policy', render: (c) => <LatePolicyPanel context={c} /> },
  { key: 'exam-eligibility', label: 'Exam eligibility', render: (c) => <ExamEligibilityPanel context={c} /> },
  { key: 'notices', label: 'Notices', render: () => <NoticesPanel /> },
  { key: 'excuses', label: 'Excuses', render: () => <ExcusesPanel /> },
  { key: 'exceptions', label: 'Exceptions & appeals', render: () => <ExceptionsAppealsPanel /> },
  { key: 'engagement', label: 'Engagement', render: () => <EngagementPanel /> },
];

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export default function TertiaryAttendanceDecisionsPage() {
  const [params, setParams] = useSearchParams();
  const [context, setContext] = useTertiaryDecisionContext();
  const online = useOnline();
  const requested = params.get('tab');
  const active = TERTIARY_DECISION_TABS.find((t) => t.key === requested) ?? TERTIARY_DECISION_TABS[0];

  const selectTab = (_event: SyntheticEvent, key: string) => {
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        out.set('tab', key);
        return out;
      },
      { replace: true },
    );
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Attendance decisions
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Attendance counts never create a decision by themselves. Every decision here is recorded
        by an authorised person, with a reason, a notice and a right of appeal.
      </Typography>
      {!online && (
        <Alert severity="warning" icon={<CloudOff />} sx={{ mb: 2 }} role="status">
          You are offline. This screen needs a connection; nothing is saved until you are back online.
        </Alert>
      )}
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <DecisionContextForm value={context} onApply={setContext} />
      </Paper>
      <Tabs
        value={active.key}
        onChange={selectTab}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Attendance decision areas"
        sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}
      >
        {TERTIARY_DECISION_TABS.map((tab) => (
          <Tab
            key={tab.key}
            value={tab.key}
            label={tab.label}
            id={`tertiary-tab-${tab.key}`}
            aria-controls={`tertiary-tabpanel-${tab.key}`}
            sx={{ minHeight: 48 }}
          />
        ))}
      </Tabs>
      <Box
        role="tabpanel"
        id={`tertiary-tabpanel-${active.key}`}
        aria-labelledby={`tertiary-tab-${active.key}`}
      >
        <ErrorBoundary>
          <Suspense fallback={<PanelSkeleton label={active.label} />}>{active.render(context)}</Suspense>
        </ErrorBoundary>
      </Box>
    </Box>
  );
}
