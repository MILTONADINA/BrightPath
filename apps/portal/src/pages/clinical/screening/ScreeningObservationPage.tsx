/**
 * US-07.6 / FR-006: record a consented screening observation under an approved
 * protocol, then optionally correct it. Protocol and unit come only from the
 * approved-protocol registry. A held observation (UNIT_INVALID,
 * PROTOCOL_UNKNOWN, CONSENT_MISSING) is shown as "held for review", never as a
 * diagnosis or an exclusion. Corrections append versions; earlier ones are kept.
 * Online only: nothing is saved locally.
 */
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  SCREENING_HOLD_CODES,
  useCorrectScreening,
  useRecordScreening,
  useScreeningProtocolRegistry,
  type CorrectScreeningInput,
  type RecordScreeningInput,
  type ScreeningResult,
} from '@/hooks/clinical/useClinicalScreening';
import { isUuid, useIntentFlow, type ClinicalError } from '../emergency/clinicalActionShared';
import { ClinicalErrorNotice, OutcomeRegion } from '../emergency/ClinicalActionNotices';
import {
  ScreeningMeasurementFields,
  type MeasurementDraft,
} from './ScreeningMeasurementFields';
import { EMPTY_MEASUREMENT, findProtocol, isMeasurementComplete } from './ScreeningMeasurementFields.helpers';
import {
  ScreeningOutcome,
  ScreeningVersionList,
} from './ScreeningVersions';
import { HOLD_COPY } from './ScreeningVersions.helpers';

const SCREENING_MESSAGES = {
  title: 'Screening observation',
  boundary:
    'A screening result is not a diagnosis and never excludes a learner automatically. Only authorized clinical staff can see it.',
  learnerLabel: 'Learner reference',
  learnerInvalid: 'Enter a valid learner reference.',
  submit: 'Record observation',
  correctTitle: 'Correct this observation',
  correctHelp: 'A correction is saved as a new version. The earlier version is kept.',
  correctSubmit: 'Save correction',
  heldRefusal: 'Not recorded. It needs review first:',
  stale:
    'This observation changed since you opened it. Its earlier versions are kept. Open the current version before correcting.',
} as const;

type Payload =
  | { mode: 'record'; input: RecordScreeningInput }
  | { mode: 'correct'; input: CorrectScreeningInput };

const HOLD_REFUSALS: readonly string[] = SCREENING_HOLD_CODES;

function screeningCopy(error: ClinicalError): string | null {
  if (error.kind === 'refused' && error.code) {
    const copy = HOLD_COPY[error.code as keyof typeof HOLD_COPY];
    return copy ? `${SCREENING_MESSAGES.heldRefusal} ${copy}` : null;
  }
  if (error.kind === 'conflict') return SCREENING_MESSAGES.stale;
  return null;
}

export default function ScreeningObservationPage() {
  const M = SCREENING_MESSAGES;
  const [params] = useSearchParams();
  const registry = useScreeningProtocolRegistry();
  const [learnerId, setLearnerId] = useState(params.get('learner_id') ?? '');
  const [draft, setDraft] = useState<MeasurementDraft>(EMPTY_MEASUREMENT);
  const [versions, setVersions] = useState<ScreeningResult[]>([]);
  const flow = useIntentFlow<Payload>(HOLD_REFUSALS);
  const record = useRecordScreening();
  const correct = useCorrectScreening();

  const latest = versions.length > 0
    ? versions.reduce((a, b) => (b.version_no > a.version_no ? b : a))
    : null;
  const mode: Payload['mode'] = latest ? 'correct' : 'record';
  const busy = record.isPending || correct.isPending;
  const complete = isMeasurementComplete(registry.options, draft);
  const learnerOk = mode === 'correct' || isUuid(learnerId);
  const canSubmit =
    registry.available && complete && learnerOk && !busy && !flow.locked && !flow.releaseBlocked;

  const onResult = (data: ScreeningResult) => {
    flow.succeeded();
    setVersions((prev) => [...prev.filter((v) => v.id !== data.id), data]);
    setDraft(EMPTY_MEASUREMENT);
  };

  const send = (payload: Payload) => {
    const handlers = {
      onSuccess: onResult,
      onError: (err: unknown) => {
        flow.failed(err, payload);
      },
    };
    if (payload.mode === 'record') record.mutate(payload.input, handlers);
    else correct.mutate(payload.input, handlers);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const protocol = findProtocol(registry.options, draft.protocolKey);
    if (!canSubmit || !protocol) return;
    const measurement = {
      intent_id: flow.intentId,
      protocol_id: protocol.protocol_id,
      protocol_version: protocol.protocol_version,
      measured_value: Number(draft.value.trim()),
      measured_unit: draft.unit,
    };
    if (latest) {
      send({
        mode: 'correct',
        input: {
          ...measurement,
          observation_group_id: latest.observation_group_id,
          base_version_no: latest.version_no,
        },
      });
    } else {
      send({ mode: 'record', input: { ...measurement, learner_id: learnerId.trim() } });
    }
  };

  const fieldsDisabled = busy || flow.locked !== null;
  const locked = flow.locked;

  return (
    <Box component="main" sx={{ maxWidth: 720, marginInline: 'auto', paddingInline: 2, paddingBlock: 3 }}>
      <Typography variant="h4" component="h1" sx={{ marginBlockEnd: 2 }}>
        {M.title}
      </Typography>
      <Alert severity="info" data-testid="screening-boundary" sx={{ marginBlockEnd: 2 }}>
        {M.boundary}
      </Alert>

      <Box
        component="form"
        noValidate
        onSubmit={onSubmit}
        aria-label={mode === 'correct' ? M.correctTitle : M.title}
      >
        {mode === 'record' ? (
          <TextField
            label={M.learnerLabel}
            value={learnerId}
            onChange={(e) => setLearnerId(e.target.value)}
            error={learnerId !== '' && !isUuid(learnerId)}
            helperText={learnerId !== '' && !isUuid(learnerId) ? M.learnerInvalid : ' '}
            disabled={fieldsDisabled}
            required
            fullWidth
            margin="normal"
            inputProps={{ autoComplete: 'off' }}
          />
        ) : (
          <>
            <Typography variant="h6" component="h2">
              {M.correctTitle}
            </Typography>
            <Typography component="p">{M.correctHelp}</Typography>
          </>
        )}
        <ScreeningMeasurementFields
          idPrefix={mode === 'correct' ? 'correction' : 'screening'}
          options={registry.options}
          available={registry.available}
          draft={draft}
          onChange={setDraft}
          disabled={fieldsDisabled}
        />
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={!canSubmit}
          sx={{ minHeight: 48, marginBlockStart: 2 }}
        >
          {mode === 'correct' ? M.correctSubmit : M.submit}
        </Button>
      </Box>

      <OutcomeRegion>
        {flow.error && (
          <ClinicalErrorNotice
            error={flow.error}
            copyFor={screeningCopy}
            onRetrySame={locked ? () => send(locked) : undefined}
            retryDisabled={busy}
          />
        )}
        {latest && !flow.error && <ScreeningOutcome result={latest} />}
      </OutcomeRegion>
      <ScreeningVersionList versions={versions} />
    </Box>
  );
}
