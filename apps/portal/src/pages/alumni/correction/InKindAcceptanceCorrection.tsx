/**
 * Feature 41 FR-008: "Correct with reason" for one accepted in-kind
 * contribution. The accepted version is never edited; a correction appends a
 * linked version with the actual custody outcome and a mandatory reason.
 * Deny by default: nothing renders without a bound, admitted operation id.
 */
import { useCallback, useState } from 'react';
import { MenuItem, TextField } from '@mui/material';
import { CorrectWithReason, type CorrectionHttp, type CorrectionSubmitResult } from '@/components/corrections';
import {
  CUSTODY_OUTCOME_LABEL,
  IN_KIND_CORRECTION_AGGREGATE,
  IN_KIND_CORRECTION_OPERATION_ID,
  IN_KIND_CUSTODY_OUTCOMES,
  inKindAfterCorrection,
  inKindCorrectionPayload,
  inKindPriorVersion,
  isInKindCustodyOutcome,
  type CorrectableInKindAcceptance,
  type InKindCustodyOutcome,
} from './inKindCorrectionPayload';

export interface InKindAcceptanceCorrectionProps {
  acceptance: CorrectableInKindAcceptance;
  operationId?: string | null;
  http?: CorrectionHttp;
  onCorrected?: (next: CorrectableInKindAcceptance) => void;
}

export function InKindAcceptanceCorrection(props: InKindAcceptanceCorrectionProps) {
  const operationId = props.operationId === undefined ? IN_KIND_CORRECTION_OPERATION_ID : props.operationId;
  const [current, setCurrent] = useState(props.acceptance);
  const [outcome, setOutcome] = useState<InKindCustodyOutcome>(props.acceptance.custodyOutcome);
  const { onCorrected } = props;

  const buildPayload = useCallback(() => inKindCorrectionPayload(current, outcome), [current, outcome]);
  const handleCommitted = useCallback(
    (result: CorrectionSubmitResult) => {
      const next = inKindAfterCorrection(current, result.body);
      if (!next) return;
      setCurrent(next);
      setOutcome(next.custodyOutcome);
      onCorrected?.(next);
    },
    [current, onCorrected],
  );

  if (!operationId) return null;

  return (
    <CorrectWithReason
      aggregatePath={IN_KIND_CORRECTION_AGGREGATE}
      recordId={current.familyId}
      correctionOperationId={operationId}
      recordLabel={`in-kind contribution${current.label ? ` from ${current.label}` : ''}`}
      priorVersion={inKindPriorVersion(current)}
      buildPayload={buildPayload}
      onCommitted={handleCommitted}
      http={props.http}
    >
      <TextField
        select
        fullWidth
        label="Actual custody outcome"
        value={outcome}
        onChange={(e) => {
          if (isInKindCustodyOutcome(e.target.value)) setOutcome(e.target.value);
        }}
        slotProps={{ select: { MenuProps: { disablePortal: false } } }}
      >
        {IN_KIND_CUSTODY_OUTCOMES.map((o) => (
          <MenuItem key={o} value={o} sx={{ minHeight: 48 }}>
            {CUSTODY_OUTCOME_LABEL[o]}
          </MenuItem>
        ))}
      </TextField>
    </CorrectWithReason>
  );
}
