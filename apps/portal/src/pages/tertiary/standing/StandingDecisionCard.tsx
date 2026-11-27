/**
 * FR-023 / FR-028: one reasoned standing decision with its reason, evidence, notice and
 * appeal state. Shows the decided code only; never a GPA or an honour label.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import type { StandingAppealRecord, StandingDecision } from '@/lib/api/academic-decisions';
import { AppealOutcomeDialog, FileAppealDialog } from './AppealDialogs';
import { appealWindow, formatDateTime, standingCodeLabel } from './standing-labels';

interface Props {
  decision: StandingDecision;
  appeals: StandingAppealRecord[];
  online: boolean;
  onAppealRecorded: (row: StandingAppealRecord) => void;
}

export type AppealState = 'none_recorded' | 'lodged' | 'upheld' | 'overturned';

export function appealStateOf(decisionId: string, appeals: StandingAppealRecord[]): {
  state: AppealState;
  filed: StandingAppealRecord | null;
  outcome: StandingAppealRecord | null;
} {
  const filed = appeals.find((a) => a.kind === 'filed' && a.decision_id === decisionId) ?? null;
  if (!filed) return { state: 'none_recorded', filed: null, outcome: null };
  const outcome = appeals.find((a) => a.kind === 'outcome' && a.appeal_id === filed.id) ?? null;
  if (!outcome) return { state: 'lodged', filed, outcome: null };
  return { state: outcome.outcome === 'overturned' ? 'overturned' : 'upheld', filed, outcome };
}

const APPEAL_STATE_TEXT: Record<AppealState, string> = {
  none_recorded: 'No appeal recorded',
  lodged: 'Appeal lodged, awaiting outcome',
  upheld: 'Appeal decided: upheld',
  overturned: 'Appeal decided: overturned',
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0, whiteSpace: 'pre-wrap' }}>{value}</Typography>
    </Box>
  );
}

export function StandingDecisionCard({ decision, appeals, online, onAppealRecorded }: Props) {
  const [fileOpen, setFileOpen] = useState(false);
  const [outcomeOpen, setOutcomeOpen] = useState(false);
  const { state, filed, outcome } = appealStateOf(decision.id, appeals);
  const windowState = appealWindow(decision);

  return (
    <Card variant="outlined" data-testid={`standing-decision-${decision.id}`}>
      <CardContent sx={{ display: 'grid', gap: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography component="h3" variant="h6">
            {standingCodeLabel(decision.standing_code)}
          </Typography>
          <Chip size="small" label={`Decision v${decision.decision_no}`} />
        </Box>
        <Box component="dl" sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { md: '1fr 1fr' }, m: 0 }}>
          <Field label="Reason" value={decision.reason} />
          <Field label="Evidence" value={decision.evidence_ref} />
          <Field label="Programme rule" value={decision.programme_rule_ref} />
          <Field label="Decided" value={formatDateTime(decision.decided_at)} />
          <Field label="Notice issued" value={formatDateTime(decision.notice_issued_at)} />
          <Field label="Appeal deadline"
            value={`${formatDateTime(decision.appeal_deadline)} (${windowState === 'open' ? 'window open' : 'window closed'})`} />
          <Field label="Appeal state" value={APPEAL_STATE_TEXT[state]} />
          {outcome?.reason && <Field label="Outcome reason" value={outcome.reason} />}
          {filed?.filed_after_deadline && filed.deadline_exception_reason && (
            <Field label="Late-appeal exception" value={filed.deadline_exception_reason} />
          )}
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {state === 'none_recorded' && (
            <Button variant="outlined" size="small" disabled={!online} onClick={() => setFileOpen(true)}>
              Record appeal lodged
            </Button>
          )}
          {state === 'lodged' && (
            <Button variant="outlined" size="small" disabled={!online} onClick={() => setOutcomeOpen(true)}>
              Record appeal outcome
            </Button>
          )}
        </Box>
      </CardContent>
      <FileAppealDialog open={fileOpen} decision={decision} online={online}
        onClose={() => setFileOpen(false)} onFiled={onAppealRecorded} />
      {filed && (
        <AppealOutcomeDialog open={outcomeOpen} appeal={filed} online={online}
          onClose={() => setOutcomeOpen(false)} onDecided={onAppealRecorded} />
      )}
    </Card>
  );
}
