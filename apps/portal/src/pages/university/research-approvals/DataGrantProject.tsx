/** One approved project's data grants: issue to a listed member, or revoke. */
import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  ListItem,
  ListItemText,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  fetchDataGrants,
  fetchGrantRecipients,
  issueDataGrant,
  revokeDataGrant,
  type DataGrantRow,
  type ProjectRow,
  type RecipientRow,
} from '@/lib/api/university/research-approvals';
import { ResearchErrorAlert } from '../research-supervision/ResearchStates';
import { parseResearchError } from '../research-supervision/research-error.helper';
import { PagedRows } from './PagedRows';
import { usePagedRows } from './usePagedRows';
import { useContentWrite } from './useContentWrite';

const PURPOSES = {
  draft_access: 'Read drafts',
  participant_data: 'Read participant data',
  public_disclosure: 'Public disclosure',
} as const;

const label = (purpose: string) => PURPOSES[purpose as keyof typeof PURPOSES] ?? purpose;

export function DataGrantProject({
  school,
  project,
  online,
}: {
  school: string;
  project: ProjectRow;
  online: boolean;
}) {
  const client = useQueryClient();
  const write = useContentWrite(
    () => void client.invalidateQueries({ queryKey: ['research-grants'] })
  );
  const grants = usePagedRows<DataGrantRow>(
    ['research-grants', 'rows', school, project.id],
    (cursor) => fetchDataGrants(school, project.id, cursor)
  );
  const recipients = usePagedRows<RecipientRow>(
    ['research-grants', 'recipients', school, project.id],
    (cursor) => fetchGrantRecipients(school, project.id, cursor)
  );
  const members = recipients.data?.pages.flatMap((page) => page.items) ?? [];
  const [holder, setHolder] = useState('');
  const [purpose, setPurpose] = useState('');
  const [to, setTo] = useState('');
  const disabled = !online || write.busy;

  function issue(event: FormEvent) {
    event.preventDefault();
    const content = { holder_user_id: holder, purpose, valid_to: `${to}T23:59:59Z` };
    void write.run([school, project.id, content], (intentId) =>
      issueDataGrant(project.id, content, intentId)
    );
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">
        {project.title}
      </Typography>
      <PagedRows
        label="data grants"
        empty="No data grant yet"
        query={grants}
        row={(grant: DataGrantRow) => (
          <ListItem key={grant.id} disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
            <ListItemText
              primary={`${grant.holder_name ?? 'Name not recorded'} · ${label(grant.purpose)}`}
              secondary={`${grant.active ? 'Active' : 'Ended'} · until ${grant.valid_to?.slice(0, 10) ?? 'not set'}`}
            />
            {grant.active && (
              <Button
                variant="outlined"
                color="error"
                disabled={disabled}
                sx={{ minHeight: 48 }}
                onClick={() =>
                  void write.run([school, project.id, 'revoke', grant.id], (intentId) =>
                    revokeDataGrant(project.id, grant.id, intentId)
                  )
                }
              >
                Revoke grant
              </Button>
            )}
          </ListItem>
        )}
      />
      <Stack component="form" spacing={2} onSubmit={issue} aria-label="Issue a data grant">
        {recipients.isError && <ResearchErrorAlert error={parseResearchError(recipients.error)} />}
        <TextField
          select
          label="Recipient"
          required
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
        >
          {members.map((member) => (
            <MenuItem key={member.user_id} value={member.user_id}>
              {member.name ?? 'Name not recorded'}
            </MenuItem>
          ))}
        </TextField>
        {recipients.hasNextPage && (
          <Button
            onClick={() => void recipients.fetchNextPage()}
            disabled={recipients.isFetchingNextPage}
            sx={{ minHeight: 48 }}
          >
            Show more members
          </Button>
        )}
        <TextField
          select
          label="Purpose"
          required
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
        >
          {Object.entries(PURPOSES).map(([key, text]) => (
            <MenuItem key={key} value={key}>
              {text}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Ends on"
          type="date"
          required
          value={to}
          onChange={(e) => setTo(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={disabled || !holder || !purpose || !to}
          sx={{ minHeight: 48 }}
        >
          Issue grant
        </Button>
      </Stack>
      {write.error && <ResearchErrorAlert error={write.error} />}
      {write.saved && (
        <Alert severity="success" role="status">
          Saved.
        </Alert>
      )}
    </Stack>
  );
}
