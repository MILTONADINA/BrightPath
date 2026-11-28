/**
 * Accept an in-kind (goods) offer under the approved valuation policy
 * (US-44.4, FR-008). Goods only.
 *
 * - Shows `approved_valuation_policy_version_id` from GET /alumni/contributions/:id.
 * - No approved policy: the Accept action is ABSENT and the reason is shown.
 * - There is no value, tax-deductible or tax-receipt control (FR-009): an
 *   estimate or a flag never establishes tax treatment.
 * - Compare-and-swap on `expected_version`; a 409 shows both versions.
 */
import { useCallback } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  useAcceptAlumniContribution,
  useAlumniContribution,
} from '@/hooks/queries/useAlumniContributions';
import type { ContributionAcceptInput, ContributionItem } from '@/lib/api/alumni-contributions';
import { ContributionDetailStatus, ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { latestAcceptanceVersion, useContributionConflictView } from './useContributionConflictView';
import { useContributionSubmit } from './useContributionSubmit';

type AcceptBody = Omit<ContributionAcceptInput, 'intent_id'>;

export interface AcceptContributionDialogProps {
  open: boolean;
  item: ContributionItem;
  alumniName: string;
  onClose: () => void;
  onExited?: () => void;
  onDone: (announcement: string) => void;
}

export function AcceptContributionDialog(props: AcceptContributionDialogProps) {
  const { open, item, alumniName, onClose, onExited, onDone } = props;
  const detail = useAlumniContribution(item.id, open);
  const accept = useAcceptAlumniContribution();

  const send = useCallback(
    (body: AcceptBody & { intent_id: string }) => accept.mutateAsync({ id: item.id, input: body }),
    [accept, item.id],
  );
  const handleSuccess = useCallback(() => {
    onDone(`Goods from ${alumniName} accepted. Custody is pending until evidence is attached.`);
    onClose();
  }, [alumniName, onClose, onDone]);
  const flow = useContributionSubmit<AcceptBody, unknown>(send, handleSuccess);
  const conflict = useContributionConflictView(detail, flow.failure);

  const policyId = detail.data?.approved_valuation_policy_version_id ?? null;
  const relationshipVersionId = item.relationship_version_id;
  const ready = Boolean(detail.data) && !detail.isError;
  const canAccept =
    ready && policyId !== null && relationshipVersionId !== null && detail.data?.state === 'OFFERED';

  const submit = () => {
    if (!detail.data || relationshipVersionId === null) return;
    conflict.markSeen();
    void flow.submit({
      relationship_version_id: relationshipVersionId,
      expected_version: latestAcceptanceVersion(detail.data),
    });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`Accept goods from ${alumniName}`}
      titleId="contribution-accept-title"
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        canAccept && flow.phase !== 'indeterminate' ? (
          <Button
            variant="contained"
            onClick={submit}
            disabled={!flow.online || flow.phase === 'submitting'}
            sx={TARGET_SX}
          >
            {flow.phase === 'submitting' ? 'Accepting…' : 'Accept goods'}
          </Button>
        ) : undefined
      }
    >
      <ContributionDetailStatus
        isLoading={detail.isLoading}
        isError={detail.isError && !detail.data}
        onRetry={() => void detail.refetch()}
      />
      {ready && (
        <Box>
          <Typography variant="subtitle2">Valuation policy version</Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }} data-testid="valuation-policy-version">
            {policyId ?? 'None approved'}
          </Typography>
        </Box>
      )}
      {ready && policyId === null && (
        <Alert severity="info" data-testid="accept-unavailable-no-policy">
          This school has no approved valuation policy, so goods cannot be accepted yet. The offer stays Offered.
          A school administrator and counsel must approve a valuation policy first.
        </Alert>
      )}
      {ready && relationshipVersionId === null && (
        <Alert severity="info" data-testid="accept-unavailable-no-relationship">
          This record has no verified alumnus relationship, so it cannot be accepted.
        </Alert>
      )}
      {ready && detail.data?.state !== 'OFFERED' && (
        <Alert severity="info">This offer is no longer in the Offered state, so it cannot be accepted again.</Alert>
      )}
      {canAccept && (
        <Typography variant="body2" color="text.secondary">
          Accepting records one versioned acceptance under this policy. Custody is confirmed separately, with
          its own evidence. No tax treatment is decided here.
        </Typography>
      )}
      {/* TODO(open-question): the spec says the accept dialog "requires evidence
          references", but AcceptContributionDto has no evidence property (the
          whitelist would refuse one). Evidence is collected on custody completion
          only until the contract adds it. */}
      <ContributionDialogFeedback
        failure={flow.failure}
        indeterminate={flow.phase === 'indeterminate'}
        onReconcile={() => void flow.reconcile()}
        reconciling={flow.phase === 'submitting'}
        conflict={
          conflict.seen ? { family: 'in_kind', yours: conflict.seen, current: conflict.current } : undefined
        }
      />
    </ContributionDialogShell>
  );
}
