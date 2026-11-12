/**
 * US-46.2 / FR-003, FR-004: the audience is derived on the server and a
 * virtual session is only ever a separate provider reference.
 *
 * - No audience, graduation-year or programme control exists, and there is
 *   no "all alumni" option: the client sends no audience at all.
 * - No audience-preview read operation exists in the API yet, so the preview
 *   says so instead of showing a client-computed count.
 * - Virtual sessions are off (O-46-1 (c)); the selector is disabled and there
 *   is no meeting-link or password field.
 */
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { STATE_COPY } from './alumniEventEditorCopy';

interface AudienceProps {
  /** The server's audience rule version for the current version, if any. */
  audienceRuleVersion: string | null;
}

export function EventAudiencePreview({ audienceRuleVersion }: AudienceProps) {
  return (
    <Box
      component="section"
      aria-labelledby="alumni-event-audience-heading"
      sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}
      data-testid="audience-preview"
    >
      <Typography id="alumni-event-audience-heading" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Who can see it
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
        <GroupsOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25 }} />
        <Typography variant="body2">{STATE_COPY.audience}</Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', color: 'text.secondary' }}>
        <InfoOutlinedIcon fontSize="small" aria-hidden sx={{ mt: 0.25 }} />
        <Typography variant="body2">
          {STATE_COPY.audienceUnavailable}
          {audienceRuleVersion ? ` Audience rule: ${audienceRuleVersion}.` : ''}
        </Typography>
      </Box>
    </Box>
  );
}

export function EventProviderSessionField() {
  return (
    <FormControl fullWidth disabled>
      <InputLabel id="alumni-event-provider-session-label">Virtual session (provider reference)</InputLabel>
      <Select
        labelId="alumni-event-provider-session-label"
        label="Virtual session (provider reference)"
        value="none"
        inputProps={{ 'aria-describedby': 'alumni-event-provider-session-help' }}
      >
        <MenuItem value="none">None: virtual sessions are not enabled</MenuItem>
      </Select>
      <FormHelperText id="alumni-event-provider-session-help">{STATE_COPY.providerSession}</FormHelperText>
    </FormControl>
  );
}
