import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import type { AlumniConsentGrantView, AlumniConsentPurpose } from '@/lib/api/alumni-consent';
import { putOwnGrant, revokeOwnGrant } from '@/lib/api/alumni-self';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { ConsentWindowFields } from './ConsentWindowFields';
import { EMPTY_WINDOW, windowOf } from './consent-window.helpers';
import { useOwnWrite } from './useOwnWrite';

const LABEL: Record<AlumniConsentPurpose, string> = {
  DIRECTORY: 'Directory',
  MENTORSHIP: 'Mentorship',
  RECRUITMENT: 'Recruitment',
  RESEARCH: 'Research',
  FUNDRAISING: 'Fundraising',
};

/** J182. The directory grant is managed by directory publication, not here. */
export function PurposeGrants({ grants, onChanged }: {
  grants: AlumniConsentGrantView[];
  onChanged: () => void;
}) {
  const [draft, setDraft] = useState(EMPTY_WINDOW);
  const write = useOwnWrite(onChanged);
  const chosen = windowOf(draft);
  return (
    <Box component="section" aria-label="Purpose consent" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">What the school may use my details for</Typography>
      <ConsentWindowFields value={draft} onChange={setDraft} />
      {grants.filter((g) => g.purpose !== 'DIRECTORY').map((grant) => (
        <Box key={grant.purpose} sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          {grant.state === 'GRANTED' ? <CheckCircleIcon color="success" /> : <RadioButtonUncheckedIcon />}
          <Typography sx={{ minWidth: 220 }}>
            {LABEL[grant.purpose]}: {grant.state === 'GRANTED' ? 'Allowed' : 'Not allowed'}
          </Typography>
          <Button
            variant="outlined"
            sx={{ minHeight: 48 }}
            disabled={write.busy || !chosen}
            onClick={() => chosen && void write.run((id) =>
              putOwnGrant(grant.purpose, { ...chosen, expected_version: grant.version }, id))}
          >
            Allow {LABEL[grant.purpose].toLowerCase()}
          </Button>
          {grant.state === 'GRANTED' && (
            <Button
              color="warning"
              sx={{ minHeight: 48 }}
              disabled={write.busy}
              onClick={() => void write.run((id) => revokeOwnGrant(grant.purpose, grant.version, id))}
            >
              Withdraw {LABEL[grant.purpose].toLowerCase()}
            </Button>
          )}
        </Box>
      ))}
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
    </Box>
  );
}
