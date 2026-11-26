import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import {
  INSTITUTION_LEVELS,
  isInstitutionLevel,
  type InstitutionLevel,
} from "@/lib/constants/institution-levels";

interface InstitutionLevelSelectProps {
  id: string;
  value: InstitutionLevel | "";
  onChange: (level: InstitutionLevel) => void;
  label?: string;
  helperText?: string;
  error?: boolean;
  disabled?: boolean;
}

/**
 * Required picker for the institution level written to `schools.level`
 * (BP-INSTITUTION-MODEL-SEMANTICS-001). It offers only the closed vocabulary
 * the backend validates with IsIn, so a school created from the portal never
 * lands with a null or free-text level.
 */
export function InstitutionLevelSelect({
  id,
  value,
  onChange,
  label = "Institution level",
  helperText,
  error,
  disabled,
}: InstitutionLevelSelectProps) {
  return (
    <TextField
      select
      id={id}
      label={label}
      value={value}
      onChange={(event) => {
        if (isInstitutionLevel(event.target.value)) onChange(event.target.value);
      }}
      required
      fullWidth
      error={error}
      disabled={disabled}
      helperText={helperText}
    >
      {INSTITUTION_LEVELS.map((level) => (
        <MenuItem key={level.value} value={level.value}>
          {level.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
