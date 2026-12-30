/**
 * Record one medication administration (Feature 07, US-07.4). A separate
 * screen from the order: an order is not an administration (FR-001/FR-004).
 *
 * The dose is recorded against the order version shown here; the server
 * refuses a wrong learner (WRONG_LEARNER), a superseded order
 * (ORDER_VERSION_STALE), an incomplete check (CHECK_MISSING) and a duplicate
 * dose, each shown as a typed banner. The nurse enters the learner record ID
 * of the learner in front of them; it is never copied from the order, so the
 * wrong-patient check is real. Missing history is "not recorded", never "not
 * given" (FR-012). Online only; nothing is saved locally.
 */

import { useEffect, useState, type FormEvent } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  useClinicalMedicationOrder,
  useRecordClinicalAdministration,
} from '@/hooks/clinical/useClinicalMedication';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { isClinicalOperationAdmitted } from '@/lib/clinical/clinical-release-gate';
import { clinicalPaths, isUuid } from '@/lib/clinical/clinical-paths';
import { CLINICAL_ERROR_COPY } from '@/lib/clinical/clinical-errors';
import {
  UNKNOWN,
  administrationHistoryStatus,
  clinicalText,
} from '@/lib/clinical/clinical-unknown-state';
import {
  ClinicalDenied,
  ClinicalLoading,
  ClinicalNotAvailable,
  ClinicalOnlineOnlyBanner,
  ClinicalReadFailure,
  ClinicalRefusalBanner,
} from '@/lib/clinical/ClinicalStateViews';
import AdministrationChecks from './AdministrationChecks';
import { allChecksConfirmed, requiredCheckCodes, toCheckResults } from './AdministrationChecks.helpers';
import type { RecordAdministrationInput } from '@/lib/clinical/clinical-types';

export default function MedicationAdministrationPage() {
  const { orderId = '' } = useParams<{ orderId: string }>();
  const online = useOnlineStatus();
  const admitted = isClinicalOperationAdmitted('clinical-medication-administration');
  const validId = isUuid(orderId);
  const order = useClinicalMedicationOrder(admitted && validId ? orderId : undefined);
  const administer = useRecordClinicalAdministration(orderId);
  const [learnerId, setLearnerId] = useState('');
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [touched, setTouched] = useState(false);
  const [lastInput, setLastInput] = useState<RecordAdministrationInput | null>(null);
  const loadedVersion = order.data?.version;

  // A re-read order (for example after ORDER_VERSION_STALE) needs fresh checks.
  useEffect(() => {
    setConfirmed({});
  }, [loadedVersion]);

  if (!admitted) {
    return (
      <Box sx={{ p: 3 }}>
        <ClinicalNotAvailable />
      </Box>
    );
  }
  if (!validId) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography role="status">{CLINICAL_ERROR_COPY.not_found}</Typography>
      </Box>
    );
  }

  const required = requiredCheckCodes(order.data?.required_check_codes);
  const checksComplete = allChecksConfirmed(required, confirmed);
  const error = administer.error;
  const blocked = !online || administer.isPending || !checksComplete || administer.isSuccess;

  const submit = (payload: RecordAdministrationInput) => {
    setLastInput(payload);
    administer.mutate(payload);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!order.data || required === null || blocked || !isUuid(learnerId)) return;
    submit({
      learner_id: learnerId.trim(),
      order_version: order.data.version,
      checks: toCheckResults(required, confirmed),
    });
  };

  const reReadOrder = () => {
    administer.reset();
    setLastInput(null);
    void administer.reloadOrder();
  };

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 2, maxWidth: 720 }}>
      <Typography variant="h4" component="h1">
        Record a dose
      </Typography>
      <ClinicalOnlineOnlyBanner online={online} />

      {order.isPending ? (
        <ClinicalLoading label="Loading the current order" />
      ) : order.isError ? (
        <ClinicalReadFailure error={order.error} onRetry={() => void order.refetch()} />
      ) : (
        <>
          <Paper variant="outlined" sx={{ p: 2 }} aria-label="Current order">
            <Typography variant="h6" component="h2">
              Current order · version {order.data.version ?? UNKNOWN}
            </Typography>
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              Learner: {order.data.learner_name?.trim() ? order.data.learner_name : UNKNOWN}
            </Typography>
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              Medication: {clinicalText(order.data.medication_ref)}
            </Typography>
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              Dosing statement: {clinicalText(order.data.dose_instruction_ref)}
            </Typography>
            <Typography>
              Doses: {administrationHistoryStatus(order.data.administration_count)}
            </Typography>
          </Paper>

          {error?.kind === 'denied' && <ClinicalDenied />}
          {error?.kind === 'not_available' && <ClinicalNotAvailable />}
          {error?.kind === 'duplicate_dose' && (
            <Alert severity="warning" icon={<WarningAmberIcon />} role="alert">
              <AlertTitle>Duplicate dose</AlertTitle>
              {CLINICAL_ERROR_COPY.duplicate_dose}
            </Alert>
          )}
          {error && !['denied', 'not_available', 'duplicate_dose'].includes(error.kind) && (
            <ClinicalRefusalBanner
              error={error}
              onRetry={lastInput && online ? () => submit(lastInput) : undefined}
            />
          )}
          {error?.kind === 'order_version_stale' && (
            <Box>
              <Button variant="outlined" onClick={reReadOrder} sx={{ minHeight: 48 }}>
                Open the current order
              </Button>
            </Box>
          )}

          {administer.isSuccess ? (
            <Paper variant="outlined" sx={{ p: 2 }} role="status" aria-live="polite">
              <Typography variant="h6" component="h2">
                Dose recorded
              </Typography>
              <Typography>
                Recorded against order version {administer.data.order_version ?? UNKNOWN}.
              </Typography>
              <Button
                component={RouterLink}
                to={clinicalPaths.encounters()}
                sx={{ mt: 1, minHeight: 48 }}
              >
                Done
              </Button>
            </Paper>
          ) : (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <form onSubmit={onSubmit} noValidate aria-label="Medication administration">
                <Stack spacing={2}>
                  <TextField
                    label="Learner record ID (confirm the learner in front of you)"
                    value={learnerId}
                    onChange={(event) => setLearnerId(event.target.value)}
                    required
                    error={touched && !isUuid(learnerId)}
                    helperText={
                      touched && !isUuid(learnerId)
                        ? 'Enter the learner record ID to confirm identity.'
                        : 'This is checked against the learner on the order.'
                    }
                    inputProps={{ autoComplete: 'off', spellCheck: false }}
                  />
                  <AdministrationChecks
                    required={required}
                    confirmed={confirmed}
                    highlight={error?.missingCheckCodes ?? []}
                    disabled={administer.isPending}
                    onToggle={(code, value) =>
                      setConfirmed((prev) => ({ ...prev, [code]: value }))
                    }
                  />
                  <Box>
                    <Button
                      type="submit"
                      variant="contained"
                      disabled={blocked}
                      sx={{ minHeight: 48 }}
                    >
                      {administer.isPending ? 'Saving…' : 'Record dose'}
                    </Button>
                  </Box>
                </Stack>
              </form>
            </Paper>
          )}
        </>
      )}
    </Box>
  );
}
