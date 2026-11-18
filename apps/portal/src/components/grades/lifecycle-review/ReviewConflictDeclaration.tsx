/**
 * Reviewer conflict-of-interest declaration (FR-007, FR-008). There is no
 * default answer: the reviewer must deliberately declare before deciding.
 */
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';

export type ConflictAnswer = 'NONE' | 'DECLARED' | null;

interface ReviewConflictDeclarationProps {
  name: string;
  value: ConflictAnswer;
  onChange: (value: ConflictAnswer) => void;
  disabled?: boolean;
}

export function ReviewConflictDeclaration({
  name,
  value,
  onChange,
  disabled,
}: ReviewConflictDeclarationProps) {
  return (
    <FormControl disabled={disabled} required>
      <FormLabel id={`${name}-label`}>Conflict of interest declaration</FormLabel>
      <RadioGroup
        aria-labelledby={`${name}-label`}
        name={name}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value as ConflictAnswer)}
      >
        <FormControlLabel
          value="NONE"
          control={<Radio />}
          label="I have no conflict of interest with this grade"
        />
        <FormControlLabel
          value="DECLARED"
          control={<Radio />}
          label="I have a conflict of interest with this grade"
        />
      </RadioGroup>
      {value === 'DECLARED' && (
        <FormHelperText data-testid="conflict-declared-help">
          A reviewer who declares a conflict cannot decide. Ask another authorised reviewer.
        </FormHelperText>
      )}
      {value === null && (
        <FormHelperText>Declare before recording a decision.</FormHelperText>
      )}
    </FormControl>
  );
}
