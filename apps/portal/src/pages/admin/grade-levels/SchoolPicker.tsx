import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import type { GradeLevelSchool } from "@/hooks/useGradeLevelSetup";

/** Shown to a holder of several schools: exactly those, nothing typed. */
export function SchoolPicker({
  schools, value, onChange,
}: {
  schools: GradeLevelSchool[];
  value: string | null;
  onChange: (school: string) => void;
}) {
  if (schools.length < 2) return null;
  return (
    <TextField select size="small" label="School" value={value ?? ""} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 240 }}>
      {schools.map((school) => (
        <MenuItem key={school.id} value={school.id}>{school.name}</MenuItem>
      ))}
    </TextField>
  );
}
