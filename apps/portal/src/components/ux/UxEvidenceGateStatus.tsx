/**
 * Feature 40 FR-003 / FR-004 / FR-005 / FR-014 (US-40.4): read-only views of
 * the evidence-gate verdicts for the release owner's evidence viewer. They
 * display verdicts computed by `ux-evidence-gates`; they never record
 * evidence, approve a release or enable an operation. "Evidence complete" is
 * explicitly labelled as not an approval.
 */
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useId, type ReactNode } from 'react';
import { UX_COPY } from '@/lib/ux/ux-copy';
import type {
  UxAttendanceResearchVerdict,
  UxIgnoredEvidence,
  UxOutcomeClaimVerdict,
  UxReleaseGateVerdict,
} from '@/lib/ux/ux-evidence-gates';
import { StatusChip } from './StatusChip';

function humanize(token: string): string {
  const t = token.toLowerCase().replace(/_/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function Section({ title, gate, children }: { title: string; gate: string; children: ReactNode }) {
  const id = useId();
  return (
    <Paper component="section" variant="outlined" aria-labelledby={id} data-ux-gate={gate} sx={{ p: 2, display: 'grid', gap: 1.5 }}>
      <Typography id={id} variant="h6" component="h2">
        {title}
      </Typography>
      {children}
    </Paper>
  );
}

function List({ label, items, testId }: { label: string; items: string[]; testId: string }) {
  if (items.length === 0) return null;
  return (
    <Box>
      <Typography component="h3" variant="subtitle2">
        {label}
      </Typography>
      <Box component="ul" data-testid={testId} sx={{ m: 0, pl: 3 }}>
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </Box>
    </Box>
  );
}

const ignoredText = (xs: UxIgnoredEvidence[]) => Array.from(new Set(xs.map((x) => `${humanize(x.kind)}: ${humanize(x.reason)}`)));

export function UxReleaseGateStatus({ verdict }: { verdict: UxReleaseGateVerdict }) {
  return (
    <Section title={`Release evidence: ${verdict.journeyId}`} gate="release">
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }} role="status" aria-live="polite">
        <StatusChip
          tone={verdict.implementationAuthorized ? 'info' : 'neutral'}
          label={verdict.implementationAuthorized ? UX_COPY.gate.implementationAuthorized : UX_COPY.gate.implementationNotAuthorized}
        />
        <StatusChip
          tone={verdict.completion === 'BLOCKED' ? 'error' : 'success'}
          label={verdict.completion === 'BLOCKED' ? UX_COPY.gate.blocked : UX_COPY.gate.complete}
        />
      </Box>
      <List label={UX_COPY.gate.missing} items={verdict.missing.map(humanize)} testId="ux-gate-missing" />
      <List label={UX_COPY.gate.ignored} items={ignoredText(verdict.ignored)} testId="ux-gate-ignored" />
    </Section>
  );
}

export function UxOutcomeClaimStatus({ verdict }: { verdict: UxOutcomeClaimVerdict }) {
  return (
    <Section title={`Outcome claim: ${verdict.journeyId} in ${verdict.environment}`} gate="outcome">
      <Box role="status" aria-live="polite">
        <StatusChip
          tone={verdict.status === 'SUPPORTED' ? 'success' : 'error'}
          label={verdict.status === 'SUPPORTED' ? `${UX_COPY.gate.supported}: ${verdict.environment}` : UX_COPY.gate.notSupported}
        />
      </Box>
      <Typography component="p" variant="body2">
        Deployed artifact: <bdi dir="ltr">{verdict.deployedArtifactDigest || '(none)'}</bdi>
      </Typography>
      <List label={UX_COPY.gate.missing} items={verdict.missing.map(humanize)} testId="ux-gate-missing" />
      <List label={UX_COPY.gate.ignored} items={ignoredText(verdict.ignored)} testId="ux-gate-ignored" />
    </Section>
  );
}

export function UxAttendanceResearchStatus({ verdict }: { verdict: UxAttendanceResearchVerdict }) {
  const tone = verdict.status === 'EVIDENCE_COMPLETE' ? 'success' : 'error';
  const label =
    verdict.status === 'EVIDENCE_COMPLETE'
      ? UX_COPY.gate.complete
      : verdict.status === 'WITHDRAW_ATTENDANCE_ROWS'
        ? UX_COPY.gate.withdraw
        : UX_COPY.gate.blocked;
  const missing = [
    ...(verdict.namedDeviceDecided ? [] : ['Named low-end Android phone (OWNER-UX-001-DEVICE)']),
    ...(verdict.commitMeasured ? [] : ['50-learner register commit on the named phone over the constrained network']),
    ...verdict.missingConditions.map(humanize),
  ];
  return (
    <Section title="Attendance usability evidence" gate="attendance">
      <Box role="status" aria-live="polite">
        <StatusChip tone={tone} label={label} />
      </Box>
      <List label={UX_COPY.gate.missing} items={missing} testId="ux-gate-missing" />
      <List label={UX_COPY.gate.ignored} items={ignoredText(verdict.ignored)} testId="ux-gate-ignored" />
    </Section>
  );
}
