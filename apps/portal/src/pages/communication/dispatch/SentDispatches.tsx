/** The school's sent messages with the state of their recipients. */
import { Alert, Button, Link, List, ListItem, ListItemText, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { fetchDeskSent } from '@/lib/api/comm-dispatch-desk';
import { useDeskList } from './useDeskList';

const WORDS = {
  pending: 'waiting',
  accepted: 'sent',
  failed: 'failed',
  suppressed: 'not sent',
  indeterminate: 'being confirmed',
} as const;

export function SentDispatches({ school }: { school: string }) {
  const { query, items } = useDeskList(['sent', school], (cursor) => fetchDeskSent(school, cursor));

  return (
    <section aria-label="Sent messages">
      <Typography variant="h6" component="h2">Sent messages</Typography>
      {query.isError ? <Alert severity="error">Sent messages could not be read.</Alert> : null}
      {query.isSuccess && items.length === 0 ? <Typography>Nothing has been sent yet.</Typography> : null}
      <List>
        {items.map((item) => (
          <ListItem key={item.dispatch_ref} disableGutters>
            <ListItemText
              primary={
                <Link component={RouterLink} to={`/communication/dispatches/${item.dispatch_ref}`}>
                  {item.purpose.replace(/_/g, ' ')}, {new Date(item.sent_at).toLocaleString()}
                </Link>
              }
              secondary={(Object.keys(WORDS) as (keyof typeof WORDS)[])
                .filter((state) => item.recipients[state] > 0)
                .map((state) => `${item.recipients[state]} ${WORDS[state]}`)
                .join(', ')}
            />
          </ListItem>
        ))}
      </List>
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()}>Show older messages</Button>
      ) : null}
    </section>
  );
}
