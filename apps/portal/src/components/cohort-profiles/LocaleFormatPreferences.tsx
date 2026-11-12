/**
 * Date, time and time-zone format preferences for the Locale settings page.
 * These are the user's existing display preferences (not a language): they
 * neither advertise nor admit a locale. Rendered only online, after the
 * profile read succeeded (feature 08 Screen Requirements: offline is an
 * online-only notice).
 *
 * OPEN QUESTION (feature 08 FR-006, INV-TRUTH-003): the locale-preference write
 * is an existing operation outside feature 08; whether the release profile
 * enables it is not stated. If the owner rules it disabled, this component must
 * render the values read-only.
 */
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

const DATE_FORMATS = [
  { value: "YYYY-MM-DD", label: "2024-01-15" },
  { value: "DD/MM/YYYY", label: "15/01/2024" },
  { value: "MM/DD/YYYY", label: "01/15/2024" },
  { value: "DD MMM YYYY", label: "15 Jan 2024" },
];

const TIME_FORMATS = [
  { value: "12h", label: "12-hour (3:30 PM)" },
  { value: "24h", label: "24-hour (15:30)" },
];

const TIME_ZONES = [
  { value: "UTC", label: "UTC" },
  { value: "Africa/Nairobi", label: "Africa/Nairobi (EAT)" },
  { value: "Africa/Lagos", label: "Africa/Lagos (WAT)" },
  { value: "Africa/Johannesburg", label: "Africa/Johannesburg (SAST)" },
  { value: "Africa/Cairo", label: "Africa/Cairo (EET)" },
  { value: "Africa/Accra", label: "Africa/Accra (GMT)" },
];

export interface FormatPreferenceValues {
  date_format?: string | null;
  time_format?: string | null;
  timezone?: string | null;
}

export type FormatPreferenceUpdate = {
  date_format?: string;
  time_format?: "12h" | "24h";
  timezone?: string;
};

function withCurrent(options: { value: string; label: string }[], current: string) {
  return options.some((o) => o.value === current)
    ? options
    : [...options, { value: current, label: current }];
}

export function LocaleFormatPreferences({
  values,
  disabled,
  onChange,
}: {
  values: FormatPreferenceValues | null | undefined;
  disabled: boolean;
  onChange: (update: FormatPreferenceUpdate) => void;
}) {
  const date = values?.date_format || "YYYY-MM-DD";
  const time = values?.time_format || "24h";
  const zone = values?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <Paper variant="outlined" component="section" aria-labelledby="formats-heading" sx={{ p: 2 }}>
      <Typography id="formats-heading" variant="h6" component="h2" sx={{ mb: 2 }}>
        Date and time formats
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 420 }}>
        <TextField
          select
          size="small"
          label="Date format"
          value={date}
          disabled={disabled}
          onChange={(e) => onChange({ date_format: e.target.value })}
        >
          {withCurrent(DATE_FORMATS, date).map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Time format"
          value={time}
          disabled={disabled}
          onChange={(e) => onChange({ time_format: e.target.value === "12h" ? "12h" : "24h" })}
        >
          {TIME_FORMATS.map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Time zone"
          value={zone}
          disabled={disabled}
          onChange={(e) => onChange({ timezone: e.target.value })}
        >
          {withCurrent(TIME_ZONES, zone).map((o) => (
            <MenuItem key={o.value} value={o.value}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
      </Stack>
    </Paper>
  );
}
