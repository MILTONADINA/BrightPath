/**
 * Current membership and the membership/decision/correction timeline of one learner
 * (FR-009, FR-012, FR-016). History is read-only and append-only: a correction is shown
 * linked to the decision it corrects, never in its place. Every status is said in words.
 * A reason the server does not project to this caller is said to be restricted, not empty.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import type {
  ProgressionCorrection,
  ProgressionDecision,
  ProgressionMembership,
} from '@/lib/api/learner-membership/progression';
import {
  ACTIVE_MEMBERSHIP_STATUS,
  closedReasonLabel,
  correctionKindLabel,
  correctionOutcomeLabel,
  decisionKindLabel,
  decisionStatusLabel,
  formatRecordedAt,
  formatSchoolDate,
  membershipOriginLabel,
  membershipStatusLabel,
} from '../progression-copy';
import { TARGET_SX, WRAP_SX } from './ProgressionStateViews.helpers';

const RESTRICTED_REASON = 'The reason is visible only to the person who decided, the reviewer and staff allowed to read reasons.';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <Typography variant="body2" sx={WRAP_SX}>
      <Box component="span" sx={{ fontWeight: 600 }}>{label}: </Box>
      <Box component="span" dir="auto">{value}</Box>
    </Typography>
  );
}

function membershipPeriod(m: ProgressionMembership): string {
  const from = formatSchoolDate(m.effective_from);
  return m.effective_to ? `${from} to ${formatSchoolDate(m.effective_to)}` : `From ${from}`;
}

export function CurrentMembershipCard({ memberships }: { memberships: ProgressionMembership[] }) {
  const current = memberships.find((m) => m.status === ACTIVE_MEMBERSHIP_STATUS) ?? null;
  return (
    <Paper variant="outlined" component="section" aria-labelledby="current-membership-heading" sx={{ p: 2, mb: 2 }}>
      <Typography id="current-membership-heading" variant="h6" component="h2">Current membership</Typography>
      {current ? (
        <Stack spacing={0.5} sx={{ mt: 1 }}>
          <Field label="Status" value={membershipStatusLabel(current.status)} />
          <Field label="Period" value={membershipPeriod(current)} />
          <Field label="Membership reference" value={current.id} />
          {current.origin ? <Field label="Started by" value={membershipOriginLabel(current.origin)} /> : null}
        </Stack>
      ) : (
        <Typography variant="body2" sx={{ mt: 1 }}>
          This learner has no current membership. A promotion, repeat or graduation needs one;
          after a withdrawal or graduation, use re-entry instead.
        </Typography>
      )}
    </Paper>
  );
}

interface TimelineProps {
  memberships: ProgressionMembership[];
  membershipsComplete: boolean;
  decisions: ProgressionDecision[];
  corrections: ProgressionCorrection[];
  correctionsComplete: boolean;
  /** Offered only when the caller may correct; the server still decides. */
  onCorrect?: (decision: ProgressionDecision) => void;
}

function DecisionEntry({ decision, corrections, onCorrect }: {
  decision: ProgressionDecision;
  corrections: ProgressionCorrection[];
  onCorrect?: (decision: ProgressionDecision) => void;
}) {
  const headingId = `decision-${decision.id}`;
  return (
    <Box component="li" aria-labelledby={headingId} sx={{ borderLeft: 4, borderColor: 'divider', pl: 2, py: 1 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <Typography id={headingId} component="h3" sx={{ fontWeight: 600 }}>
          {decisionKindLabel(decision.kind)}: {decisionStatusLabel(decision.status)}
        </Typography>
        {corrections.length > 0 ? <Chip size="small" label={`${corrections.length} linked correction(s)`} /> : null}
      </Stack>
      <Stack spacing={0.25} sx={{ mt: 0.5 }}>
        <Field label="Takes effect" value={formatSchoolDate(decision.effective_from)} />
        <Field label="Policy version" value={decision.policy_version_id} />
        <Field label="Evidence snapshot" value={decision.evidence_snapshot_ref} />
        <Field label="Notice" value={decision.notice_ref} />
        <Field label="Appeal route" value={decision.appeal_ref} />
        <Field label="Reason" value={decision.reason ?? RESTRICTED_REASON} />
        <Field label="Recorded" value={formatRecordedAt(decision.created_at)} />
        {decision.effect_id ? <Field label="Membership created" value={decision.effect_id} /> : null}
      </Stack>
      {corrections.length > 0 ? (
        <Box component="ul" aria-label="Linked corrections" sx={{ pl: 2, mt: 1 }}>
          {corrections.map((c) => (
            <Typography component="li" variant="body2" key={c.id} sx={WRAP_SX}>
              {correctionKindLabel(c.kind)}: {correctionOutcomeLabel(c.outcome)}, recorded {formatRecordedAt(c.created_at)}
              {c.replacement_decision_id ? `. Replaced by decision ${c.replacement_decision_id}` : ''}
            </Typography>
          ))}
        </Box>
      ) : null}
      {onCorrect ? (
        <Button size="small" variant="text" sx={{ mt: 1, ...TARGET_SX }} onClick={() => onCorrect(decision)}
          aria-label={`Record a correction or appeal outcome for the ${decisionKindLabel(decision.kind)} decision recorded ${formatRecordedAt(decision.created_at)}`}>
          Record a correction or appeal outcome
        </Button>
      ) : null}
    </Box>
  );
}

export function ProgressionHistoryTimeline(props: TimelineProps) {
  const { memberships, membershipsComplete, decisions, corrections, correctionsComplete, onCorrect } = props;
  const byDecision = (id: string) => corrections.filter((c) => c.decision_id === id);
  const earlier = memberships.filter((m) => m.status !== ACTIVE_MEMBERSHIP_STATUS);
  return (
    <Box component="section" aria-labelledby="history-heading">
      <Typography id="history-heading" variant="h6" component="h2">Decision history</Typography>
      <Box component="ol" aria-label="Decisions, newest first" sx={{ listStyle: 'none', p: 0, m: 0, mt: 1, display: 'grid', gap: 1 }}>
        {decisions.map((d) => (
          <DecisionEntry key={d.id} decision={d} corrections={byDecision(d.id)} onCorrect={onCorrect} />
        ))}
      </Box>
      {!correctionsComplete ? (
        <Typography variant="body2" sx={{ mt: 1 }}>Some corrections may not be shown yet.</Typography>
      ) : null}
      {earlier.length > 0 ? (
        <Box component="section" aria-labelledby="earlier-memberships-heading" sx={{ mt: 2 }}>
          <Typography id="earlier-memberships-heading" variant="subtitle1" component="h2">Earlier memberships</Typography>
          <Box component="ul" sx={{ pl: 2 }}>
            {earlier.map((m) => (
              <Typography component="li" variant="body2" key={m.id} sx={WRAP_SX}>
                {membershipStatusLabel(m.status)}
                {m.closed_reason ? ` by ${closedReasonLabel(m.closed_reason)}` : ''}. {membershipPeriod(m)}. Reference {m.id}
              </Typography>
            ))}
          </Box>
        </Box>
      ) : null}
      {!membershipsComplete ? (
        <Typography variant="body2" sx={{ mt: 1 }}>Some earlier memberships may not be shown yet.</Typography>
      ) : null}
    </Box>
  );
}
