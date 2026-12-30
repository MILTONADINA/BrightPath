/**
 * Attach a finance settlement to an unverified money claim (US-44.3, FR-005,
 * FR-006) through POST /alumni/contributions/finance-links.
 *
 * There is NO amount field: the amount is read from the finance ledger, never
 * typed. The reported currency must equal the settlement currency; an
 * unresolved or incompatible reference is refused (422) and the claim stays
 * unverified, adding nothing to any total.
 */
import { useCallback, useState } from 'react';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useLinkAlumniFinanceContribution } from '@/hooks/queries/useAlumniContributions';
import type { ContributionFinanceLinkInput, ContributionItem } from '@/lib/api/alumni-contributions';
import { ContributionDialogShell } from './ContributionDialogShell';
import { TARGET_SX } from './ContributionDialogShell.helpers';
import { ContributionDialogFeedback } from './ContributionDialogFeedback';
import { useContributionSubmit } from './useContributionSubmit';

type LinkBody = Omit<ContributionFinanceLinkInput, 'intent_id'>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CURRENCY = /^[A-Z]{3}$/;

export interface AttachSettlementDialogProps {
  open: boolean;
  item: ContributionItem;
  alumniName: string;
  onClose: () => void;
  onExited?: () => void;
  onDone: (announcement: string) => void;
}

export function AttachSettlementDialog(props: AttachSettlementDialogProps) {
  const { open, item, alumniName, onClose, onExited, onDone } = props;
  const [settlementId, setSettlementId] = useState('');
  const [currency, setCurrency] = useState('');
  const link = useLinkAlumniFinanceContribution();

  const send = useCallback(
    (body: LinkBody & { intent_id: string }) => link.mutateAsync(body),
    [link],
  );
  const handleSuccess = useCallback(() => {
    onDone(`Settlement linked for ${alumniName}. The contribution now counts from the finance ledger.`);
    onClose();
  }, [alumniName, onClose, onDone]);
  const flow = useContributionSubmit<LinkBody, unknown>(send, handleSuccess);

  const relationshipVersionId = item.relationship_version_id;
  const settlementValid = UUID.test(settlementId.trim());
  const currencyValid = CURRENCY.test(currency);
  const locked = flow.phase === 'indeterminate' || flow.phase === 'submitting';
  const canSubmit = relationshipVersionId !== null && settlementValid && currencyValid && flow.online;

  const submit = () => {
    if (relationshipVersionId === null) return;
    void flow.submit({
      alumni_id: item.alumni_id,
      relationship_version_id: relationshipVersionId,
      finance_settlement_id: settlementId.trim(),
      currency,
    });
  };

  return (
    <ContributionDialogShell
      open={open}
      title={`Attach a settlement for ${alumniName}`}
      titleId="contribution-attach-settlement-title"
      onClose={onClose}
      onExited={onExited}
      online={flow.online}
      primary={
        flow.phase === 'indeterminate' ? undefined : (
          <Button variant="contained" onClick={submit} disabled={!canSubmit || locked} sx={TARGET_SX}>
            {flow.phase === 'submitting' ? 'Linking…' : 'Link settlement'}
          </Button>
        )
      }
    >
      <Typography variant="body2" color="text.secondary">
        Record the money in Finance first, then link its settlement here. The amount comes from the finance
        ledger; it is never typed. Until a settlement is linked, this claim stays unverified and is not counted.
      </Typography>
      <TextField
        label="Finance settlement reference"
        value={settlementId}
        onChange={(event) => setSettlementId(event.target.value)}
        required
        disabled={locked}
        error={settlementId !== '' && !settlementValid}
        helperText={settlementId !== '' && !settlementValid ? 'Enter the settlement reference exactly as Finance shows it.' : ' '}
      />
      <TextField
        label="Settlement currency (ISO code)"
        value={currency}
        onChange={(event) => setCurrency(event.target.value.toUpperCase().slice(0, 3))}
        required
        disabled={locked}
        error={currency !== '' && !currencyValid}
        helperText="Must be the settlement's own currency, for example KES."
        sx={{ maxWidth: 280 }}
      />
      {/* TODO(open-question): the link operation creates a new finance-family
          record; the contract has no field binding it to this legacy row, so
          the legacy row itself stays LEGACY_UNVERIFIED after a link. */}
      <ContributionDialogFeedback
        failure={flow.failure}
        indeterminate={flow.phase === 'indeterminate'}
        onReconcile={() => void flow.reconcile()}
        reconciling={flow.phase === 'submitting'}
      />
    </ContributionDialogShell>
  );
}
