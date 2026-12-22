/**
 * Feature 18 FR-007 / FR-019: prepare and decide one financial correction.
 *
 * States shown: waiting for approval, approved, refused by the approver,
 * refused for lack of remaining value (headroom), and conflict (stale base,
 * changed state, reused intent). Every send carries an in-memory intent id;
 * nothing is queued or stored (FR-006).
 */
import { useRef, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { hasTypedInput } from '@/components/unsaved-input/typed-input';
import {
  decideCorrection,
  getSettlement,
  prepareCorrection,
} from '@/lib/api/financial/finance-adjustments/client';
import {
  offlineFailure,
  type FinanceAdjustmentsFailure,
} from '@/lib/api/financial/finance-adjustments/errors';
import { IntentLedger } from '@/lib/api/financial/finance-adjustments/intent';
import type {
  CorrectionRecord,
  DecideCorrectionInput,
  SettlementRecord,
} from '@/lib/api/financial/finance-adjustments/types';
import { AdjustmentsPageShell, FailureNotice, StatusLabel } from './components/AdjustmentsStatus';
import { CorrectionPrepareForm } from './components/CorrectionPrepareForm';
import { CorrectionResultPanel } from './components/CorrectionResultPanel';
import { CorrectionSourceStep } from './components/CorrectionSourceStep';
import { isHeadroomRefusal } from './components/failure-text-helper';
import {
  correctionRequestKey,
  EMPTY_CORRECTION,
  validateCorrection,
  type CorrectionField,
  type CorrectionFormErrors,
  type CorrectionFormValues,
} from './correction-form-helper';

const APPROVALS_PATH = '/finance/adjustments/corrections/approvals';

export default function CorrectionsPage() {
  const online = useOnlineStatus();
  const prepareLedger = useRef(new IntentLedger());
  const decideLedger = useRef(new IntentLedger());
  const [source, setSource] = useState<SettlementRecord | null>(null);
  const [loadingSource, setLoadingSource] = useState(false);
  const [values, setValues] = useState<CorrectionFormValues>({ ...EMPTY_CORRECTION });
  const [errors, setErrors] = useState<CorrectionFormErrors>({});
  const [record, setRecord] = useState<CorrectionRecord | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  useUnsavedInputGuard(
    source !== null && record === null && hasTypedInput(values),
    JSON.stringify(values)
  );
  const guardedLeave = useGuardedLeave();

  const loadSource = async (id: string) => {
    if (!online) return setFailure(offlineFailure());
    setLoadingSource(true);
    setFailure(null);
    setSource(null);
    setRecord(null);
    const result = await getSettlement(id);
    setLoadingSource(false);
    if (result.ok) setSource(result.value);
    else setFailure(result.failure);
  };

  const onChange = (field: CorrectionField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const prepare = async (event: FormEvent) => {
    event.preventDefault();
    if (!source || pending) return;
    const checked = validateCorrection(values, source);
    setErrors(checked.errors);
    if (!checked.input) return;
    if (!online) return setFailure(offlineFailure());
    setPending(true);
    setFailure(null);
    const intentId = prepareLedger.current.intentFor(correctionRequestKey(checked.input));
    const result = await prepareCorrection(checked.input, intentId);
    setPending(false);
    if (result.ok) {
      setRecord(result.value);
      prepareLedger.current.clear();
    } else setFailure(result.failure);
  };

  const decide = async (input: DecideCorrectionInput) => {
    if (!record || pending) return;
    if (!online) return setFailure(offlineFailure());
    setPending(true);
    setFailure(null);
    const key = JSON.stringify([record.id, input.decision, input.note ?? null]);
    const result = await decideCorrection(record.id, input, decideLedger.current.intentFor(key));
    setPending(false);
    if (result.ok) {
      setRecord(result.value);
      decideLedger.current.clear();
    } else setFailure(result.failure);
  };

  return (
    <AdjustmentsPageShell
      id="corrections-title"
      title="Financial corrections"
      description="Correct a recorded settlement by adding a linked correction. The original record is kept unchanged. A correction needs a preparer and a different approver."
      online={online}
    >
      {failure ? (
        <Box>
          {isHeadroomRefusal(failure) ? (
            <StatusLabel tone="stopped" label="Refused: not enough remaining value" />
          ) : failure.kind === 'conflict' ? (
            <StatusLabel tone="unknown" label="Conflict" />
          ) : null}
          <FailureNotice failure={failure} />
        </Box>
      ) : null}
      <CorrectionSourceStep
        source={source}
        loading={loadingSource}
        online={online}
        onLoad={(id) => {
          if (source || record) void guardedLeave(() => loadSource(id));
          else void loadSource(id);
        }}
      />
      {source && !record ? (
        <CorrectionPrepareForm
          source={source}
          values={values}
          errors={errors}
          onChange={onChange}
          onSubmit={(event) => {
            void prepare(event);
          }}
          pending={pending}
          online={online}
          retryLabel={failure?.kind === 'indeterminate'}
        />
      ) : null}
      {record ? (
        <CorrectionResultPanel
          record={record}
          pending={pending}
          online={online}
          onDecide={(input) => {
            void decide(input);
          }}
        />
      ) : null}
      <Box component="nav" aria-label="Correction approvals" sx={{ mt: 3 }}>
        <Typography>
          To approve or refuse a correction prepared by someone else, open the list of corrections
          waiting for approval.
        </Typography>
        <Link href={APPROVALS_PATH} sx={{ display: 'inline-block', py: 1.5 }}>
          Corrections waiting for approval
        </Link>
      </Box>
    </AdjustmentsPageShell>
  );
}
