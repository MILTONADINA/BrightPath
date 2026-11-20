/**
 * Fee drafts and versions (feature 19 Screen Requirements, FR-007, US-19.1/2
 * portal half). Lists drafts, shows the selected draft's scope summary,
 * edits it as a new draft version, publishes it as a frozen version and shows
 * its version history. Online-only: nothing is queued, cached to storage or
 * replayed; the server decides publication, scope and conflicts.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listFeeDrafts } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { FeeDraftSummary } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
  TARGET_SX,
} from './CollectionStates';
import { FeeDraftEditor } from './FeeDraftEditor';
import { FeeDraftScopeSummary } from './FeeDraftScopeSummary';
import { FeePublishDialog } from './FeePublishDialog';
import { FeeVersionHistory } from './FeeVersionHistory';

const DRAFTS_KEY = ['finance-collection', 'fee-drafts'] as const;

type Mode = { kind: 'view' } | { kind: 'edit' } | { kind: 'create' };

export default function FeeDraftsPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const [publishOpen, setPublishOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const drafts = useInfiniteQuery({
    queryKey: DRAFTS_KEY,
    queryFn: ({ pageParam }) => listFeeDrafts(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });

  const rows = drafts.data?.pages.flatMap((p) => p.items) ?? [];
  const selected = rows.find((d) => d.id === selectedId) ?? null;

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['finance-collection'] });

  const onSaved = (saved: FeeDraftSummary) => {
    setSelectedId(saved.id);
    setMode({ kind: 'view' });
    setNotice(`Draft saved as version ${saved.version}.`);
    refresh();
  };

  const failure = drafts.isError ? classifyCollectionError(drafts.error, { mutation: false, online }) : null;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Fee drafts and versions
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Prepare a fee as a draft, then publish it as a frozen version. Only a published version
        can be used to issue invoices.
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Box role="status" aria-live="polite" sx={{ minHeight: 24, mb: 1 }}>
        {notice}
      </Box>

      {failure && <CollectionFailureNotice failure={failure} onRetry={() => void drafts.refetch()} />}

      {!failure && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '320px 1fr' } }}>
          <Paper variant="outlined" component="nav" aria-label="Fee drafts" sx={{ p: 1 }}>
            <Button
              variant="outlined"
              fullWidth
              disabled={!online}
              onClick={() => {
                setMode({ kind: 'create' });
                setNotice(null);
              }}
              sx={{ ...TARGET_SX, mb: 1 }}
            >
              New fee draft
            </Button>
            {drafts.isPending && <CollectionLoading label="Loading fee drafts" />}
            {drafts.isSuccess && rows.length === 0 && (
              <CollectionEmpty title="No fee drafts yet">Start with a new fee draft.</CollectionEmpty>
            )}
            {rows.length > 0 && (
              <List dense>
                {rows.map((d) => (
                  <ListItem key={d.id} disablePadding>
                  <ListItemButton
                    selected={d.id === selectedId}
                    aria-current={d.id === selectedId ? 'true' : undefined}
                    onClick={() => {
                      setSelectedId(d.id);
                      setMode({ kind: 'view' });
                      setNotice(null);
                    }}
                    sx={{ minHeight: 48 }}
                  >
                    <ListItemText
                      primary={d.name}
                      secondary={`Draft version ${d.version}${d.ambiguities.length ? ' · needs details' : ''}`}
                    />
                  </ListItemButton>
                  </ListItem>
                ))}
              </List>
            )}
            {drafts.hasNextPage && (
              <Button
                fullWidth
                onClick={() => void drafts.fetchNextPage()}
                disabled={drafts.isFetchingNextPage}
                sx={TARGET_SX}
              >
                Show more drafts
              </Button>
            )}
          </Paper>

          <Paper variant="outlined" component="section" aria-label="Selected fee draft" sx={{ p: 2 }}>
            {mode.kind === 'create' && (
              <FeeDraftEditor draft={null} onSaved={onSaved} onCancel={() => setMode({ kind: 'view' })} />
            )}
            {mode.kind === 'edit' && selected && (
              <FeeDraftEditor
                key={`${selected.id}:${selected.version}`}
                draft={selected}
                onSaved={onSaved}
                onCancel={() => setMode({ kind: 'view' })}
              />
            )}
            {mode.kind === 'view' && !selected && (
              <CollectionEmpty title="Choose a draft">Select a fee draft to see its scope and versions.</CollectionEmpty>
            )}
            {mode.kind === 'view' && selected && (
              <>
                <FeeDraftScopeSummary draft={selected} />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Button variant="outlined" disabled={!online} onClick={() => setMode({ kind: 'edit' })} sx={TARGET_SX}>
                    Edit draft
                  </Button>
                  <Button
                    variant="contained"
                    disabled={!online || selected.ambiguities.length > 0}
                    onClick={() => setPublishOpen(true)}
                    sx={TARGET_SX}
                  >
                    Publish version
                  </Button>
                </Box>
                <FeeVersionHistory draftId={selected.id} />
                <FeePublishDialog
                  key={`${selected.id}:${selected.version}`}
                  draft={selected}
                  open={publishOpen}
                  onClose={() => {
                    setPublishOpen(false);
                    refresh();
                  }}
                  onPublished={(version) => {
                    setPublishOpen(false);
                    setNotice(`Version ${version.version} published and frozen.`);
                    refresh();
                  }}
                />
              </>
            )}
          </Paper>
        </Box>
      )}
    </Box>
  );
}
