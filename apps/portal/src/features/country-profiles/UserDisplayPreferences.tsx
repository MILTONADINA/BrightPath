/**
 * UserDisplayPreferences: the signed-in user's own language and date/time
 * display format (moved unchanged in behaviour from the previous
 * LocaleSettingsPage). These are per-user display choices; they never change
 * the school's country profile, time zone or currency, or any stored value.
 */
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { useLocale } from '@/hooks/useLocale';

const DATE_FORMATS: Array<[string, string]> = [
  ['YYYY-MM-DD', '2024-01-15'],
  ['DD/MM/YYYY', '15/01/2024'],
  ['MM/DD/YYYY', '01/15/2024'],
  ['DD MMM YYYY', '15 Jan 2024'],
];

export function UserDisplayPreferences() {
  const { supportedLocales, userPreference, currentLocale, isLoading, updatePreference, isUpdating, error } = useLocale();
  if (isLoading || error) return null;

  return (
    <Box component="section" aria-labelledby="user-display-heading" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="user-display-heading" component="h2" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Your display preferences
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <FormControl size="small" disabled={isUpdating}>
          <InputLabel id="user-locale-label">Language</InputLabel>
          <Select
            labelId="user-locale-label"
            label="Language"
            value={supportedLocales.some((l) => l.locale_code === currentLocale) || currentLocale === 'en' ? currentLocale : ''}
            onChange={(e) => updatePreference({ locale_code: String(e.target.value) })}
          >
            {supportedLocales.map((l) => <MenuItem key={l.id} value={l.locale_code}>{l.locale_name}</MenuItem>)}
            {supportedLocales.length === 0 && <MenuItem value="en">English</MenuItem>}
          </Select>
        </FormControl>
        <FormControl size="small" disabled={isUpdating}>
          <InputLabel id="user-date-format-label">Date format</InputLabel>
          <Select
            labelId="user-date-format-label"
            label="Date format"
            value={userPreference?.date_format || 'YYYY-MM-DD'}
            onChange={(e) => updatePreference({ date_format: String(e.target.value) })}
          >
            {DATE_FORMATS.map(([v, sample]) => <MenuItem key={v} value={v}>{sample}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small" disabled={isUpdating}>
          <InputLabel id="user-time-format-label">Time format</InputLabel>
          <Select
            labelId="user-time-format-label"
            label="Time format"
            value={userPreference?.time_format || '12h'}
            onChange={(e) => updatePreference({ time_format: e.target.value as '12h' | '24h' })}
          >
            <MenuItem value="12h">12-hour (3:30 PM)</MenuItem>
            <MenuItem value="24h">24-hour (15:30)</MenuItem>
          </Select>
        </FormControl>
      </Box>
    </Box>
  );
}
