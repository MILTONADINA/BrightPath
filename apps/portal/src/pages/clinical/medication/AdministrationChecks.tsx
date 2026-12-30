/**
 * Required safety checks for one administration (Feature 07, US-07.4).
 *
 * The check list comes from the current order (school-configured codes).
 * Nothing is pre-confirmed by software: every box starts unchecked, and the
 * nurse cannot record "administered" to skip a check. When the order carries
 * no check list, recording is blocked ("check required"), deny by default.
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { allChecksConfirmed } from './AdministrationChecks.helpers';

export const CHECK_REQUIRED_COPY =
  "A required safety check isn't complete. Finish it before recording this dose.";
export const CHECKS_UNAVAILABLE_COPY =
  'The required checks for this order are not available, so a dose cannot be recorded here. Follow your school’s medication procedure and contact your clinical lead.';

interface Props {
  required: string[] | null;
  confirmed: Record<string, boolean>;
  highlight: readonly string[];
  disabled: boolean;
  onToggle: (code: string, value: boolean) => void;
}

export default function AdministrationChecks({
  required,
  confirmed,
  highlight,
  disabled,
  onToggle,
}: Props) {
  if (required === null) {
    return (
      <Alert severity="warning" icon={<LockOutlinedIcon />} role="alert">
        <AlertTitle>Check required</AlertTitle>
        {CHECKS_UNAVAILABLE_COPY}
      </Alert>
    );
  }
  const complete = allChecksConfirmed(required, confirmed);
  return (
    <FormControl component="fieldset" required error={!complete} variant="standard">
      <FormLabel component="legend">Required safety checks</FormLabel>
      <FormGroup>
        {required.map((code) => (
          <FormControlLabel
            key={code}
            sx={{ minHeight: 48 }}
            control={
              <Checkbox
                checked={confirmed[code] === true}
                onChange={(event) => onToggle(code, event.target.checked)}
                disabled={disabled}
                inputProps={{ 'aria-describedby': 'administration-checks-help' }}
              />
            }
            label={highlight.includes(code) ? `${code} (still required)` : code}
          />
        ))}
      </FormGroup>
      <FormHelperText id="administration-checks-help" role={complete ? undefined : 'status'}>
        {complete ? 'All required checks confirmed.' : `Check required. ${CHECK_REQUIRED_COPY}`}
      </FormHelperText>
    </FormControl>
  );
}
