/**
 * The course offering a slot belongs to (feature 89 FR-022.2), picked from the
 * offerings mapped to the chosen class section. A learner's personal timetable
 * shows a slot only when it names an offering they are registered for.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useTimetableSlotOfferings } from '@/hooks/useTimetableDraft/queries';

interface OfferingFieldProps {
  classSectionId: string;
  value: string;
  disabled?: boolean;
  onChange: (offeringId: string) => void;
}

export function OfferingField({ classSectionId, value, disabled, onChange }: OfferingFieldProps) {
  const offerings = useTimetableSlotOfferings(classSectionId);

  if (offerings.isError) {
    return (
      <Alert
        severity="error"
        role="alert"
        action={<Button onClick={() => void offerings.refetch()} sx={{ minHeight: 48 }}>Retry</Button>}
      >
        Could not load. Try again.
      </Alert>
    );
  }

  return (
    <TextField
      select
      label="Course offering (optional)"
      value={value}
      disabled={disabled || !classSectionId || offerings.isLoading}
      helperText={
        offerings.data?.length === 0 ? 'No offering is mapped to this class section.' : undefined
      }
      onChange={(e) => onChange(e.target.value)}
    >
      <MenuItem value="">No offering</MenuItem>
      {(offerings.data ?? []).map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
    </TextField>
  );
}
