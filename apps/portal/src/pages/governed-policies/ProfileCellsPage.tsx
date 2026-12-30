import { useState, type FormEvent } from 'react';
import { Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import {
  fetchProfileCellDrafts,
  fetchProfileCellPublications,
  publishProfileCells,
} from '@/lib/api/profile-cells-api';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { ProfileCellDraftForm } from './ProfileCellDraftForm';
import { usePagedList } from './usePagedList';

function ProfileCells({ profileKey }: { profileKey: string }) {
  const drafts = usePagedList(
    (cursor) => fetchProfileCellDrafts(profileKey, cursor),
    [profileKey, 'd']
  );
  const published = usePagedList(
    (cursor) => fetchProfileCellPublications(profileKey, cursor),
    [profileKey, 'p']
  );
  const reload = () => {
    drafts.reload();
    published.reload();
  };
  return (
    <Stack spacing={2}>
      <ProfileCellDraftForm profileKey={profileKey} onSaved={reload} />
      <PagedSection
        title="Drafts"
        list={drafts}
        empty="There are no drafts."
        renderRow={(d) => (
          <Card key={d.id} variant="outlined">
            <CardContent>
              <Typography sx={{ mb: 1 }}>
                Drafted {new Date(d.created_at).toLocaleString()} on version {d.base_version} (
                {d.reason}):{' '}
                {d.cells.map((c) => `${c.dimension}/${c.subject} ${c.status}`).join('; ')}
              </Typography>
              <IntentForm
                submitLabel="Publish"
                onDone={reload}
                send={(intent_id) => publishProfileCells(d.id, intent_id)}
              />
            </CardContent>
          </Card>
        )}
      />
      <PagedSection
        title="Published versions"
        list={published}
        empty="Nothing has been published."
        renderRow={(p) => (
          <Typography key={p.id}>
            Version {p.profile_version}, in force from {new Date(p.effective_from).toLocaleString()}
            , approved by {p.approved_by}
          </Typography>
        )}
      />
    </Stack>
  );
}

export default function ProfileCellsPage() {
  const [entry, setEntry] = useState('');
  const [profileKey, setProfileKey] = useState('');
  const open = (event: FormEvent) => {
    event.preventDefault();
    if (/^[a-z][a-z0-9_.-]{0,63}$/.test(entry)) setProfileKey(entry);
  };
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Stack spacing={2}>
        <Typography variant="h4" component="h1">
          Profile cells
        </Typography>
        <Stack component="form" direction="row" spacing={1} onSubmit={open}>
          <TextField
            label="Release profile name"
            helperText="A small letter first, then small letters, digits, dot, dash or underscore"
            value={entry}
            onChange={(e) => setEntry(e.target.value)}
          />
          <Button type="submit" variant="contained" sx={{ minHeight: 48 }}>
            Open
          </Button>
        </Stack>
        {profileKey && <ProfileCells key={profileKey} profileKey={profileKey} />}
      </Stack>
    </Box>
  );
}
