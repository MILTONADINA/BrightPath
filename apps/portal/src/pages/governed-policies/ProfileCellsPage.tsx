import { useState, type FormEvent } from 'react';
import { Box, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ScheduleIcon from '@mui/icons-material/Schedule';
import BlockIcon from '@mui/icons-material/Block';
import {
  fetchProfileCellDrafts,
  fetchProfileCells,
  publishProfileCells,
} from '@/lib/api/profile-cells-api';
import { IntentForm } from './IntentForm';
import { PagedSection } from './PagedSection';
import { ProfileCellDraftForm } from './ProfileCellDraftForm';
import { usePagedList } from './usePagedList';

const STATUS_ICON: Record<string, typeof BlockIcon> = {
  EVIDENCED: CheckCircleIcon,
  PLANNED: ScheduleIcon,
  UNAVAILABLE: BlockIcon,
};

function ProfileCells({ profileKey }: { profileKey: string }) {
  const drafts = usePagedList(
    (after) => fetchProfileCellDrafts(profileKey, after),
    [profileKey, 'd']
  );
  const cells = usePagedList((after) => fetchProfileCells(profileKey, after), [profileKey, 'c']);
  const reload = () => {
    drafts.reload();
    cells.reload();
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
                Drafted {new Date(d.created_at).toLocaleString()} on version {d.base_version}:{' '}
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
        title="Published cells"
        list={cells}
        empty="Nothing has been published."
        renderRow={(c) => {
          const Icon = STATUS_ICON[c.status] ?? BlockIcon;
          return (
            <Stack key={c.id} direction="row" spacing={1}>
              <Icon aria-hidden="true" />
              <Typography>
                Version {c.profile_version}: {c.dimension} / {c.subject}, {c.label}, {c.status}
              </Typography>
            </Stack>
          );
        }}
      />
    </Stack>
  );
}

export default function ProfileCellsPage() {
  const [entry, setEntry] = useState('');
  const [profileKey, setProfileKey] = useState('');
  const open = (event: FormEvent) => {
    event.preventDefault();
    if (/^[A-Za-z0-9_.-]{1,64}$/.test(entry)) setProfileKey(entry);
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
            helperText="Letters, digits, dot, dash and underscore"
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
