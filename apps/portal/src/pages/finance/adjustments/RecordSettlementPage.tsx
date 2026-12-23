/**
 * Feature 18 FR-007 / FR-021: record one cash or bank settlement.
 *
 * Steps: enter, check exactly what will be posted, record. The intent id is
 * held in memory per distinct request, so retrying after an unknown result
 * cannot record twice; nothing is queued or stored while offline (FR-006).
 */
import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useLocation } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { hasTypedInput } from '@/components/unsaved-input/typed-input';
import { recordManualSettlement } from '@/lib/api/financial/finance-adjustments/client';
import {
  offlineFailure,
  type FinanceAdjustmentsFailure,
} from '@/lib/api/financial/finance-adjustments/errors';
import { IntentLedger } from '@/lib/api/financial/finance-adjustments/intent';
import type {
  RecordSettlementInput,
  SettlementRecord,
} from '@/lib/api/financial/finance-adjustments/types';
import { AdjustmentsPageShell, FailureNotice, LoadingState } from './components/AdjustmentsStatus';
import { SettlementFormFields } from './components/SettlementFormFields';
import { SettlementConfirmation, SettlementResult } from './components/SettlementReview';
import {
  EMPTY_SETTLEMENT,
  settlementRequestKey,
  validateSettlement,
  type SettlementField,
  type SettlementFormErrors,
  type SettlementFormValues,
} from './settlement-form-helper';
import { useStatementLearners } from './useStatementLearners';
import { carriedLearnerOf } from './carried-learner';

type Step = 'edit' | 'confirm' | 'done';

export default function RecordSettlementPage() {
  const online = useOnlineStatus();
  const learners = useStatementLearners();
  const ledger = useRef(new IntentLedger());
  // PAYER-TEXT-7: the learner a statement link carries; nobody types it.
  const carried = carriedLearnerOf(useLocation().state);
  const [values, setValues] = useState<SettlementFormValues>({ ...EMPTY_SETTLEMENT, student_id: carried });
  const [errors, setErrors] = useState<SettlementFormErrors>({});
  const [step, setStep] = useState<Step>('edit');
  const [input, setInput] = useState<RecordSettlementInput | null>(null);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  const [record, setRecord] = useState<SettlementRecord | null>(null);
  // A carried learner is not something the person typed: leaving loses nothing.
  const typed = { ...values, student_id: values.student_id === carried ? '' : values.student_id };
  useUnsavedInputGuard(step !== 'done' && hasTypedInput(typed), JSON.stringify(values));

  const onChange = (field: SettlementField, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const review = (event: FormEvent) => {
    event.preventDefault();
    const checked = validateSettlement(values);
    setErrors(checked.errors);
    setFailure(null);
    if (!checked.input) return;
    setInput(checked.input);
    setStep('confirm');
  };

  const post = async (event: FormEvent) => {
    event.preventDefault();
    if (!input || pending) return;
    if (!online) {
      setFailure(offlineFailure());
      return;
    }
    setPending(true);
    setFailure(null);
    const intentId = ledger.current.intentFor(settlementRequestKey(input));
    const result = await recordManualSettlement(input, intentId);
    setPending(false);
    if (result.ok) {
      setRecord(result.value);
      setStep('done');
    } else {
      setFailure(result.failure);
    }
  };

  const startAgain = () => {
    ledger.current.clear();
    setValues({ ...EMPTY_SETTLEMENT });
    setInput(null);
    setRecord(null);
    setFailure(null);
    setErrors({});
    setStep('edit');
  };

  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <AdjustmentsPageShell
      id="record-settlement-title"
      title="Record a cash or bank settlement"
      description="Record money received at the school by cash or by bank. This records what the school received; it is not an online payment confirmation."
      online={online}
    >
      {failure ? <FailureNotice failure={failure} /> : null}
      {step !== 'done' ? (
        <Alert severity="info" data-testid="settlement-unsaved-notice" sx={{ my: 2 }}>
          Not recorded yet: these details are only on this page. Closing or reloading this tab, or
          losing this device, loses them. If that happens while recording, entering the same
          reference again is refused when it was already recorded.
        </Alert>
      ) : null}
      {step === 'edit' ? (
        <Box component="form" noValidate onSubmit={review} aria-label="Settlement details">
          {errorCount > 0 ? (
            <Alert severity="error" sx={{ my: 2 }}>
              <AlertTitle>Check the details</AlertTitle>
              {`${errorCount} ${errorCount === 1 ? 'field needs' : 'fields need'} attention. Each one is marked below.`}
            </Alert>
          ) : null}
          <SettlementFormFields
            values={values}
            errors={errors}
            onChange={onChange}
            disabled={false}
            learners={learners}
          />
          <Button type="submit" variant="contained" sx={{ mt: 2 }}>
            Check details
          </Button>
        </Box>
      ) : null}
      {step === 'confirm' && input ? (
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            void post(event);
          }}
          aria-label="Confirm settlement"
        >
          <SettlementConfirmation input={input} learner={learners.labelFor(input.student_id)} />
          {pending ? (
            <LoadingState label="Recording the settlement. Not recorded until the server confirms it. Do not close this page." />
          ) : null}
          <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
            <Button
              type="button"
              variant="outlined"
              onClick={() => setStep('edit')}
              disabled={pending}
            >
              Back to edit
            </Button>
            <Button type="submit" variant="contained" disabled={pending || !online}>
              {failure?.kind === 'indeterminate'
                ? 'Try again with the same details'
                : 'Record settlement'}
            </Button>
          </Stack>
        </Box>
      ) : null}
      {step === 'done' && record ? (
        <>
          <SettlementResult record={record} learner={learners.labelFor(record.student_id)} />
          <Button type="button" variant="outlined" onClick={startAgain} sx={{ mt: 2 }}>
            Record another settlement
          </Button>
        </>
      ) : null}
    </AdjustmentsPageShell>
  );
}
