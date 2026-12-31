/**
 * FR-007 / FR-008 / US-90.4 (BP-BLUEPRINT-0582-001): GPA rule version editor.
 * A checklist of every treatment element with a required choice; nothing is
 * preselected and nothing is defaulted. While any element is unstated the
 * screen names it ("GPA cannot be calculated: repeat treatment is not
 * defined") and activation is not offered. The backend refusal (422
 * GPA.RULE.INCOMPLETE / INVALID_VALUE) stays authoritative.
 */
import { useMemo, useRef, useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useActivateGpaRule, useCurrentGpaRule } from '@/hooks/useTranscriptGpaConfig';
import {
  classifyConfigError,
  GPA_RULE_ELEMENTS,
  newIntentId,
  type GpaRuleElement,
  type GpaTreatments,
} from '@/lib/api/transcript-gpa-config';
import { ConfigErrorAlert, ConfigSkeleton, OnlineOnlyNotice } from '../scale/ConfigStates';
import {
  completeTreatments,
  elementsFromServerMessage,
  ELEMENT_LABELS,
  missingElements,
  optionsFor,
  refusalMessage,
  valueLabel,
} from './gpaRuleTreatments';

interface Props {
  /** FR-025: false shows the rule in force only. */
  writesOffered?: boolean;
}

export function GpaRuleEditor({ writesOffered = true }: Props) {
  const online = useOnlineStatus();
  const current = useCurrentGpaRule();
  const activate = useActivateGpaRule();
  const [treatments, setTreatments] = useState<GpaTreatments>({});
  const intentRef = useRef<string>(newIntentId());
  const markSaved = useUnsavedDraft(treatments, activate.isPending);
  const leave = useGuardedLeave();

  const missing = useMemo(() => missingElements(treatments), [treatments]);
  // A changed rule is a different intent; an unchanged one keeps its intent so a
  // retry after a lost response cannot activate a second version.
  const replaceTreatments = (next: (prev: GpaTreatments) => GpaTreatments) => {
    intentRef.current = newIntentId();
    activate.reset();
    setTreatments(next);
  };
  const choose = (element: GpaRuleElement, value: string) =>
    replaceTreatments((prev) => ({ ...prev, [element]: value }));

  if (current.isLoading) return <ConfigSkeleton label="Loading the GPA rule in force" />;
  const currentError = current.error ? classifyConfigError(current.error) : null;
  if (currentError && !['not_configured', 'incomplete', 'refused'].includes(currentError.kind)) {
    return <ConfigErrorAlert error={currentError} onRetry={() => void current.refetch()} />;
  }
  const inForce = current.data;
  const storedMissing = currentError ? elementsFromServerMessage(currentError.message) : [];
  const activateError = activate.error ? classifyConfigError(activate.error) : null;
  const serverMissing = activateError ? elementsFromServerMessage(activateError.message) : [];
  const complete = completeTreatments(treatments);
  const canActivate = online && complete !== null && !activate.isPending;

  const submit = () => {
    if (!canActivate || !complete) return;
    activate.mutate(
      { intent_id: intentRef.current, treatments: complete },
      { onSuccess: () => { markSaved(treatments); intentRef.current = newIntentId(); } },
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {!online && <OnlineOnlyNotice />}
      {inForce && (
        <Alert severity="info" action={writesOffered && <Button color="inherit" size="small" onClick={() => { void leave(async () => replaceTreatments(() => ({ ...inForce.treatments }))); }}>Start from this version</Button>}>
          GPA rule version {inForce.version_no} is in force. Versions are append-only; saving creates the next version.
        </Alert>
      )}
      {currentError?.kind === 'not_configured' && (
        <Alert severity="info" role="status">
          <AlertTitle>Not configured</AlertTitle>
          No GPA rule configured yet. No GPA is calculated until every treatment below is stated and activated.
        </Alert>
      )}
      {currentError && currentError.kind !== 'not_configured' && (
        <Alert severity="error" role="alert">
          <AlertTitle>Rule in force is incomplete</AlertTitle>
          {refusalMessage(storedMissing) ?? currentError.message}
        </Alert>
      )}

      {!writesOffered ? (
        <>
          <Alert severity="info" role="status">Changing the GPA rule is not available in your school&apos;s release.</Alert>
          {inForce && (
            <Box component="ul" aria-label="GPA rule in force">
              {GPA_RULE_ELEMENTS.map((element) => {
                const value = inForce.treatments[element];
                return (
                  <li key={element}>
                    {ELEMENT_LABELS[element]}: {value ? valueLabel(value) : 'not stated'}
                  </li>
                );
              })}
            </Box>
          )}
        </>
      ) : (
        <>
          <Box component="section" aria-labelledby="gpa-rule-checklist" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography id="gpa-rule-checklist" variant="h6" component="h3">Treatment checklist</Typography>
            {GPA_RULE_ELEMENTS.map((element) => {
              const unstated = missing.includes(element);
              const labelId = `gpa-rule-${element}`;
              return (
                <FormControl key={element} required error={unstated} component="fieldset">
                  <FormLabel id={labelId} component="legend" sx={{ textTransform: 'capitalize' }}>{ELEMENT_LABELS[element]}</FormLabel>
                  <RadioGroup row aria-labelledby={labelId} value={treatments[element] ?? ''}
                    onChange={(e) => choose(element, e.target.value)}>
                    {optionsFor(element).map((value) => (
                      <FormControlLabel key={value} value={value} control={<Radio />} label={valueLabel(value)} />
                    ))}
                  </RadioGroup>
                  <FormHelperText>{unstated ? 'Required: choose a treatment' : 'Stated'}</FormHelperText>
                </FormControl>
              );
            })}
          </Box>

          <Box aria-live="polite">
            {missing.length > 0 ? (
              <Alert severity="warning">{refusalMessage(missing)}</Alert>
            ) : (
              <Alert severity="success">Every treatment is stated. The rule can be activated.</Alert>
            )}
          </Box>
          {activateError && (
            serverMissing.length > 0 ? (
              <Alert severity="error" role="alert"><AlertTitle>Refused</AlertTitle>{refusalMessage(serverMissing)}</Alert>
            ) : (
              <ConfigErrorAlert error={activateError} onReload={() => { activate.reset(); void current.refetch(); }} onRetry={submit} />
            )
          )}
          {activate.isSuccess && <Alert severity="success" role="status">GPA rule version {activate.data.version_no} activated.</Alert>}
          <Box>
            <Button variant="contained" onClick={submit} disabled={!canActivate}>
              {activate.isPending ? 'Activating...' : 'Activate GPA rule version'}
            </Button>
          </Box>
        </>
      )}
    </Box>
  );
}
