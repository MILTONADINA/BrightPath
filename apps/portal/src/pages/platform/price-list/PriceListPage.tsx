/**
 * P8-60: one operator drafts a price list, country region map or trial terms
 * version and a second approves it (POST /platform/pricing/versions and
 * .../:draftId/approve, price-list.controller.ts). The backend decides who may;
 * the portal gate is presentation only.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, List, ListItem, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import EditNoteIcon from '@mui/icons-material/EditNote';
import HistoryIcon from '@mui/icons-material/History';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { ApproveDialog } from './ApproveDialog';
import { DraftDialog } from './DraftDialog';
import { newestPayload } from './draft-fields';
import {
  hasNewerDraft, isNotGranted, KINDS, PRICE_LIST_ENTRY_OPERATION, readVersions, replacedBy, WHO_MAY_APPROVE,
  WHO_MAY_USE, type Kind, type PriceVersion,
} from './price-list-api';
import { useContentIntents } from './useContentIntents';
import { VersionValues } from './VersionValues';

const STATES = {
  draft: { label: 'Draft, waiting for a second operator', icon: <EditNoteIcon fontSize="small" /> },
  approved: { label: 'Approved', icon: <CheckCircleIcon fontSize="small" /> },
  superseded: { label: 'Replaced', icon: <HistoryIcon fontSize="small" /> },
  unapproved: { label: 'Not approved', icon: <HistoryIcon fontSize="small" /> },
} as const;

export default function PriceListPage() {
  const projection = useCapabilityProjection();
  const allowed = projectionAdmits(projection, PRICE_LIST_ENTRY_OPERATION);
  const [kind, setKind] = useState<Kind>('price_list');
  const [drafting, setDrafting] = useState(false);
  const [approving, setApproving] = useState<PriceVersion | null>(null);
  const intents = useContentIntents();
  const versions = useQuery({
    queryKey: ['platform', 'price-list', kind], queryFn: () => readVersions(kind), enabled: allowed, retry: false,
  });
  if (projection.status === 'loading') return <Skeleton aria-label="Loading access" />;
  if (!allowed) return <Alert severity="warning">The price list is not available for this account.</Alert>;
  const items = versions.data ?? [];
  const newDraft = <Box>
    <Button variant="contained" sx={{ minHeight: 48 }} onClick={() => setDrafting(true)}>New draft</Button>
  </Box>;
  const done = () => {
    setDrafting(false);
    setApproving(null);
    void versions.refetch();
  };
  return <Stack spacing={2} sx={{ p: 2, maxWidth: 800 }}>
    <Typography component="h1" variant="h5">Price list and trial terms</Typography>
    <Typography>One operator saves a draft. A different operator approves it.</Typography>
    <TextField select label="What to publish" value={kind} onChange={(event) => setKind(event.target.value as Kind)}>
      {KINDS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
    </TextField>
    {versions.isPending ? <Skeleton aria-label="Loading versions" />
      : isNotGranted(versions.error) ? <>
        <Alert severity="warning">{WHO_MAY_USE}</Alert>
        {/* A first write records a newly installed roster (FR-056). */}
        {newDraft}
      </>
      : versions.isError ? <Alert severity="error"
        action={<Button sx={{ minHeight: 48 }} onClick={() => void versions.refetch()}>Retry</Button>}>
        Could not load. Try again.
      </Alert>
      : <>
        {newDraft}
        {items.length === 0 ? <Typography>No versions yet.</Typography> : <List>
          {items.map((item) => <ListItem key={item.id} divider sx={{ display: 'block' }}>
            <Stack direction="row" spacing={1} alignItems="center">
              {STATES[item.state].icon}<Typography>{STATES[item.state].label}</Typography>
            </Stack>
            <Typography variant="body2">Takes effect {new Date(item.effective_at).toLocaleString()}</Typography>
            <VersionValues version={item} />
            {item.state === 'draft' && <Typography variant="body2">
              {hasNewerDraft(item, items) ? 'A newer draft exists, so this one cannot be approved.' : WHO_MAY_APPROVE}
            </Typography>}
            {item.state === 'draft' && !hasNewerDraft(item, items) && <Button sx={{ minHeight: 48 }} onClick={() => setApproving(item)}
              aria-label={`Approve draft taking effect ${new Date(item.effective_at).toLocaleString()}`}>Approve</Button>}
          </ListItem>)}
        </List>}
      </>}
    {drafting && <DraftDialog kind={kind} from={newestPayload(items)} intents={intents} onClose={() => setDrafting(false)} onSaved={done} />}
    {approving && <ApproveDialog draft={approving} replaces={replacedBy(approving, items)} intents={intents}
      onClose={() => { setApproving(null); void versions.refetch(); }} onApproved={done} />}
  </Stack>;
}
