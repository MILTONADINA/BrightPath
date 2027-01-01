import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { OwnVisibilityGrant } from '@/lib/api/alumni-self';
import { words } from './visibility-words.helpers';

const AUDIENCE = { SAME_SCHOOL_ALUMNI: 'alumni of this school', STAFF: 'school staff' };

/** The details shown now. A withdrawn or expired grant shows nothing. */
export function VisibilityList({ grants, disabled, onStop }: {
  grants: OwnVisibilityGrant[];
  disabled: boolean;
  onStop: (grant: OwnVisibilityGrant) => void;
}) {
  const shown = grants.filter((g) => g.state === 'GRANTED');
  if (shown.length === 0) return <Typography>None of your details are shown to anyone.</Typography>;
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {shown.map((g) => {
        const name = `${words(g.field)} for ${words(g.purpose).toLowerCase()} to ${AUDIENCE[g.audience]}`;
        return (
          <Box component="li" key={`${g.field}|${g.purpose}|${g.audience}`}
            sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography>
              {name}{g.window_end ? `, until ${g.window_end.slice(0, 10)}` : ''}
            </Typography>
            <Button color="warning" sx={{ minHeight: 48 }} disabled={disabled}
              aria-label={`Stop showing ${name}`} onClick={() => onStop(g)}>
              Stop showing
            </Button>
          </Box>
        );
      })}
    </Box>
  );
}
