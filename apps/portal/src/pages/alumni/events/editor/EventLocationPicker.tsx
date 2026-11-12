/**
 * US-46.1 / FR-002: the place is a validated reference, never free text. A
 * school venue reference is confirmed by POST /alumni/event-locations/validate
 * into a `location_ref_id`; external places stay disabled (O-46-1 (d)).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import PlaceIcon from '@mui/icons-material/Place';
import { useAlumniEventIntent, useValidateAlumniEventLocation } from '@/hooks/useAlumniEventSetup';
import { readAlumniEventProblem, type AlumniEventProblem } from './alumniEventProblem';
import { STATE_COPY, codeLine } from './alumniEventEditorCopy';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Props {
  organizationId: string | null;
  locationRefId: string;
  disabled?: boolean;
  onValidated: (locationRefId: string) => void;
}

function problemText(problem: AlumniEventProblem): string {
  if (problem.kind === 'denied') return 'You do not have permission to confirm venues.';
  if (problem.kind === 'disabled') return STATE_COPY.disabled;
  if (problem.kind === 'offline') return STATE_COPY.offline;
  if (problem.kind === 'indeterminate') {
    return 'We could not confirm the venue check. "Confirm venue" re-sends the same request, so it cannot create a second record.';
  }
  return codeLine(problem.code, 'The venue could not be confirmed.');
}

export function EventLocationPicker({ organizationId, locationRefId, disabled, onValidated }: Props) {
  const [venueRef, setVenueRef] = useState('');
  const [problem, setProblem] = useState<AlumniEventProblem | null>(null);
  const intent = useAlumniEventIntent();
  const validate = useValidateAlumniEventLocation();
  const venueValid = UUID.test(venueRef.trim());

  const confirm = async () => {
    if (!organizationId || !venueValid) return;
    const input = { organization_id: organizationId, kind: 'SCHOOL_VENUE' as const, venue_ref: venueRef.trim() };
    setProblem(null);
    try {
      const result = await validate.mutateAsync({ input, intentId: intent.intentFor(input) });
      intent.settle();
      onValidated(result.location_ref_id);
    } catch (error) {
      const next = readAlumniEventProblem(error);
      // A definite refusal settles the intent; an unknown outcome keeps it for replay.
      if (next.kind !== 'indeterminate' && next.kind !== 'offline') intent.settle();
      setProblem(next);
    }
  };

  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component="legend" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Where
      </Typography>
      <RadioGroup aria-label="Kind of place" value="SCHOOL_VENUE" name="alumni-event-place-kind">
        <FormControlLabel
          value="SCHOOL_VENUE"
          control={<Radio sx={{ p: 1.5 }} />}
          label="School venue"
          disabled={disabled}
        />
        <FormControlLabel
          value="EXTERNAL"
          control={<Radio sx={{ p: 1.5 }} />}
          label="External place (not available)"
          disabled
        />
      </RadioGroup>
      <Typography variant="body2" color="text.secondary">
        {STATE_COPY.externalPlace}
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <TextField
          label="School venue reference"
          value={venueRef}
          disabled={disabled || !organizationId}
          onChange={(e) => setVenueRef(e.target.value)}
          error={venueRef !== '' && !venueValid}
          helperText={
            venueRef !== '' && !venueValid
              ? 'Enter the venue reference from the school venue register.'
              : 'The reference from the school venue register. Typed place names are not accepted.'
          }
          sx={{ flex: '1 1 18rem' }}
        />
        <Button
          variant="outlined"
          onClick={() => void confirm()}
          disabled={disabled || !organizationId || !venueValid || validate.isPending}
          sx={{ minHeight: 48 }}
        >
          {validate.isPending ? 'Confirming…' : 'Confirm venue'}
        </Button>
      </Box>
      {locationRefId ? (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1 }} data-testid="location-confirmed">
          <CheckCircleOutlineIcon color="success" aria-hidden />
          <Typography variant="body2">Confirmed school venue (reference {locationRefId.slice(0, 8)}…)</Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
          <PlaceIcon fontSize="small" aria-hidden />
          <Typography variant="body2">No confirmed place yet. An event cannot be published without one.</Typography>
        </Box>
      )}
      {problem && (
        <Alert severity="error" role="alert">
          {problemText(problem)}
        </Alert>
      )}
    </Box>
  );
}
