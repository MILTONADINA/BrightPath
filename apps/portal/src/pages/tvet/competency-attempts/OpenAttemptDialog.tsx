/**
 * Open an assessment attempt under the approved reassessment policy
 * (FR-009, FR-010). Shows the policy limits and the support offer; on
 * COMPETENCY.ATTEMPTS_EXHAUSTED it shows the appeal route and support and
 * offers no retry; on COMPETENCY.POLICY_PRECONDITION_FAILED it names the unmet
 * condition (interval, fee, safety) with the support and appeal route (US-91.5). A lost response is retried with the SAME intent_id, so the
 * server returns the same attempt instead of creating another.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useOpenCompetencyAttempt } from '@/hooks/useTvet/competencyAttempts';
import {
  competencyErrorCode,
  competencyErrorDetails,
  newCompetencyIntentId,
  type CompetencyAttempt,
  type CompetencyRuleVersionView,
  type CompetencyUnitVersionView,
} from './competency-contract';
import {
  COMPETENCY_OFFLINE_COPY,
  describeCompetencyConditions,
  describeCompetencyInterval,
  describeCompetencyRefusal,
  useCompetencyOnline,
  type CompetencyRefusal,
} from './competency-copy';

export interface OpenAttemptDialogProps {
  open: boolean;
  onClose: () => void;
  organizationId: string;
  studentId: string;
  unitVersion: CompetencyUnitVersionView;
  /** null when the rule read is unavailable: the server still applies the policy. */
  rule: CompetencyRuleVersionView | null;
  priorAttempts: number | null;
  onOpened: (attempt: CompetencyAttempt) => void;
}

interface Exhausted {
  appealRoute: string | null;
  remedialSupport: string | null;
}

interface Unmet extends Exhausted {
  conditions: string[];
}

function offerFrom(details: Record<string, unknown>): Exhausted {
  return {
    appealRoute: typeof details.appealRoute === 'string' ? details.appealRoute : null,
    remedialSupport: typeof details.remedialSupport === 'string' ? details.remedialSupport : null,
  };
}

function asStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string');
  return typeof value === 'string' ? [value] : [];
}

function PolicyLimits({ rule, priorAttempts }: { rule: CompetencyRuleVersionView | null; priorAttempts: number | null }) {
  if (!rule) {
    return (
      <Alert severity="info">
        The policy limits could not be loaded. The server applies the approved policy when you open the attempt.
      </Alert>
    );
  }
  const policy = rule.attemptPolicy;
  if (!policy) {
    return (
      <Alert severity="info">
        No reassessment policy is in force for rule version {rule.version}. Only a first attempt can be opened.
      </Alert>
    );
  }
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 0.5 }}>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Permitted attempts</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {policy.maxAttempts}
        {priorAttempts !== null ? ` (${priorAttempts} used)` : ''}
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Time limit</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {policy.windowDays === null ? 'None stated by the rule' : `${policy.windowDays} days from the first attempt`}
      </Typography>
      {policy.minIntervalDays != null && (
        <>
          <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Minimum interval</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0 }}>
            {describeCompetencyInterval(policy.minIntervalDays)}
          </Typography>
        </>
      )}
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Cost</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>
        {policy.costRequired ? 'A settled reassessment fee is required' : 'No fee condition'}
      </Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Support offered</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>{policy.remedialSupport ?? 'None stated by the rule'}</Typography>
      <Typography component="dt" variant="body2" sx={{ fontWeight: 600 }}>Appeal route</Typography>
      <Typography component="dd" variant="body2" sx={{ m: 0 }}>{policy.appealRoute}</Typography>
    </Box>
  );
}

export function OpenAttemptDialog({
  open,
  onClose,
  organizationId,
  studentId,
  unitVersion,
  rule,
  priorAttempts,
  onOpened,
}: OpenAttemptDialogProps) {
  const online = useCompetencyOnline();
  const mutation = useOpenCompetencyAttempt();
  // One intent per open form; reused on every retry until the server answers.
  const [intentId, setIntentId] = useState(newCompetencyIntentId);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [serverNamed, setServerNamed] = useState<string[]>([]);
  const [refusal, setRefusal] = useState<CompetencyRefusal | null>(null);
  const [exhausted, setExhausted] = useState<Exhausted | null>(null);
  const [unmet, setUnmet] = useState<Unmet | null>(null);
  const [opened, setOpened] = useState<CompetencyAttempt | null>(null);

  const preconditions = [
    ...new Set([...(rule?.attemptPolicy?.safetyPreconditions ?? []), ...serverNamed]),
  ];

  const close = () => {
    setIntentId(newCompetencyIntentId());
    setConfirmed([]);
    setServerNamed([]);
    setRefusal(null);
    setExhausted(null);
    setUnmet(null);
    setOpened(null);
    onClose();
  };

  const toggle = (key: string) =>
    setConfirmed((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const submit = async () => {
    if (!online || exhausted) return;
    setRefusal(null);
    setUnmet(null);
    try {
      const attempt = await mutation.mutateAsync({
        organizationId,
        studentId,
        unitKey: unitVersion.unit_key,
        unitVersionId: unitVersion.id,
        intentId,
        safetyConfirmations: [...confirmed].sort(),
      });
      setOpened(attempt);
      setIntentId(newCompetencyIntentId());
      onOpened(attempt);
    } catch (error) {
      const code = competencyErrorCode(error);
      const details = competencyErrorDetails(error);
      if (code === 'COMPETENCY.ATTEMPTS_EXHAUSTED') {
        setExhausted(offerFrom(details));
        return;
      }
      if (code === 'COMPETENCY.POLICY_PRECONDITION_FAILED') {
        const missing = asStringList(details.missing).filter(
          (m) => m !== 'cost_settlement' && m !== 'reassessment_policy',
        );
        setServerNamed((prev) => [...new Set([...prev, ...missing])]);
        setUnmet({ ...offerFrom(details), conditions: describeCompetencyConditions(details) });
      }
      setRefusal(describeCompetencyRefusal(error));
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="open-attempt-title">
      <DialogTitle id="open-attempt-title">Open assessment attempt</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">
            Unit {unitVersion.unit_key}, version {unitVersion.version_no}. Every attempt is kept; none is overwritten.
          </Typography>
          <PolicyLimits rule={rule} priorAttempts={priorAttempts} />
          {preconditions.length > 0 && !opened && !exhausted && (
            <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
              <Typography component="legend" variant="subtitle2">Safety preconditions met</Typography>
              {preconditions.map((key) => (
                <FormControlLabel
                  key={key}
                  control={<Checkbox checked={confirmed.includes(key)} onChange={() => toggle(key)} />}
                  label={key}
                />
              ))}
            </Box>
          )}
          {!online && <Alert severity="warning">{COMPETENCY_OFFLINE_COPY}</Alert>}
          {exhausted && (
            <Alert severity="info" role="status">
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                You have used all permitted attempts. You can appeal or ask for support.
              </Typography>
              <Typography variant="body2">Appeal route: {exhausted.appealRoute ?? 'Ask the registrar'}</Typography>
              {exhausted.remedialSupport && (
                <Typography variant="body2">Support: {exhausted.remedialSupport}</Typography>
              )}
            </Alert>
          )}
          {refusal && !exhausted && (
            <Alert severity={refusal.kind === 'denied' ? 'error' : 'warning'} role="alert">
              {refusal.message}
              {unmet?.conditions.map((c) => (
                <Typography key={c} variant="body2">{c}</Typography>
              ))}
              {unmet && (unmet.appealRoute || unmet.remedialSupport) && (
                <>
                  {unmet.remedialSupport && (
                    <Typography variant="body2">Support: {unmet.remedialSupport}</Typography>
                  )}
                  {unmet.appealRoute && (
                    <Typography variant="body2">Appeal route: {unmet.appealRoute}</Typography>
                  )}
                </>
              )}
            </Alert>
          )}
          {opened && (
            <Alert severity="success" role="status">
              Attempt {opened.attempt_no} is open.
              {opened.support_offered ? ` Support offered: ${opened.support_offered}.` : ''}
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{opened || exhausted ? 'Close' : 'Cancel'}</Button>
        {!opened && !exhausted && (
          <Button variant="contained" onClick={() => { void submit(); }} disabled={!online || mutation.isPending}>
            {mutation.isPending ? 'Opening…' : refusal?.kind === 'error' ? 'Retry' : 'Open attempt'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
