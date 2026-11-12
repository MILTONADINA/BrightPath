/**
 * FR-025 / US-90.13: which recognition fields a transcript request may carry for one
 * issuer. A field is listed as "may appear" only when the backend returns it in
 * `published` (approved award + granted consent + issuer policy authorizes the field);
 * every other award is shown as withheld with the reason. The private award projection
 * is unaffected by being withheld here.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { isUuid, useRecognitionFields } from '@/hooks/useAcademicDecisions';
import { DecisionEmpty, DecisionErrorNotice, DecisionSkeleton } from '@/pages/tertiary/standing/decision-states';
import { withheldReasonText } from './recognition-labels';

export function RecognitionFieldsCheck({ online }: { online: boolean }) {
  const [requestInput, setRequestInput] = useState('');
  const [issuerInput, setIssuerInput] = useState('');
  const [query, setQuery] = useState<{ requestId: string; issuerId: string } | null>(null);
  const [touched, setTouched] = useState(false);
  const fields = useRecognitionFields(online ? query?.requestId ?? null : null, query?.issuerId ?? null);

  const requestValid = isUuid(requestInput);
  const issuerValid = issuerInput.trim().length > 0 && issuerInput.trim().length <= 100;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (requestValid && issuerValid) setQuery({ requestId: requestInput.trim(), issuerId: issuerInput.trim() });
  };

  const data = fields.data;
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 600 }}>Transcript recognition fields</Typography>
      <Box component="form" onSubmit={submit} sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <TextField size="small" label="Transcript request ID" value={requestInput}
          onChange={(e) => setRequestInput(e.target.value)} error={touched && !requestValid}
          helperText={touched && !requestValid ? 'Enter the transcript request ID (UUID).' : ' '} />
        <TextField size="small" label="Issuer" value={issuerInput}
          onChange={(e) => setIssuerInput(e.target.value)} error={touched && !issuerValid}
          helperText={touched && !issuerValid ? 'Enter the issuer identifier.' : ' '} />
        <Button type="submit" variant="outlined" disabled={!online}>Check fields</Button>
      </Box>

      {fields.isLoading && fields.fetchStatus !== 'idle' && <DecisionSkeleton label="Checking recognition fields" />}
      {fields.error && <DecisionErrorNotice error={fields.error} onRetry={() => void fields.refetch()} />}

      {data && (
        <Box sx={{ display: 'grid', gap: 1 }} data-testid="recognition-fields-result">
          <Typography variant="body2">
            Issuer {data.issuer_id}: {data.schema_version === null
              ? 'no disclosure policy configured'
              : `disclosure policy version ${data.schema_version}`}
          </Typography>
          {data.published.length === 0 && data.withheld.length === 0 && (
            <DecisionEmpty title="No recognition fields" body="No award decision exists, so the transcript carries no recognition field." />
          )}
          {data.published.length > 0 && (
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>May appear on this transcript</Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
                {data.published.map((field) => <Chip key={field} size="small" color="success" label={field} />)}
              </Box>
            </Box>
          )}
          {data.withheld.length > 0 && (
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Withheld from this transcript</Typography>
              <List dense aria-label="Withheld recognition fields">
                {data.withheld.map((item) => (
                  <ListItem key={`${item.award_code}-${item.reason}`} disableGutters>
                    <ListItemText primary={item.award_code} secondary={withheldReasonText(item.reason)} />
                  </ListItem>
                ))}
              </List>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
