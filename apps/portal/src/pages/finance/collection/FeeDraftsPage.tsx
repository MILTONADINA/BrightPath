/**
 * Fee drafts and versions (feature 19 Screen Requirements, FR-007, US-19.1/2
 * portal half). Lists the declared fee-policy page (`data` + `meta`), shows the
 * selected row's declared scope, edits a draft as a new revision, publishes it
 * as a frozen version and shows the academic year's published versions.
 * Online-only: nothing is queued, cached to storage or replayed; the server
 * decides publication, scope and conflicts.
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
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { listFeePolicies } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { FeePolicyVersion } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { FeeDraftEditor } from './FeeDraftEditor';
import { FeeDraftScopeSummary } from './FeeDraftScopeSummary';
import { FeePublishDialog } from './FeePublishDialog';
import { FeeVersionHistory } from './FeeVersionHistory';

const DRAFTS_KEY = ['finance-collection', 'fee-drafts'] as const;

type Mode = { kind: 'view' } | { kind: 'edit'; draft: FeePolicyVersion } | { kind: 'create' };

const rowSecondary = (row: FeePolicyVersion): string =>
  row.status === 'published'
    ? `Published version ${row.version_no ?? '—'}`
    : `Draft revision ${row.revision}`;

/** `authoring={false}` is the approver's publication screen: list and publish only. */
export default function FeeDraftsPage({ authoring = true }: { authoring?: boolean }) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const guardedLeave = useGuardedLeave();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: 'view' });
  const [publishOpen, setPublishOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const drafts = useInfiniteQuery({
    queryKey: DRAFTS_KEY,
    queryFn: ({ pageParam }) => listFeePolicies(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    retry: false,
  });

  const rows = drafts.data?.pages.flatMap((p) => p.data) ?? [];
  const selected = rows.find((d) => d.id === selectedId) ?? null;
  // Editing is only possible on a draft; any other row keeps the read view.
  const editing = mode.kind === 'edit';

  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['finance-collection'] });

  const onSaved = (saved: FeePolicyVersion) => {
    setSelectedId(saved.id);
    setMode({ kind: 'view' });
    setNotice(`Draft saved as revision ${saved.revision}.`);
    refresh();
  };

  const onSavedWithNewerInput = (saved: FeePolicyVersion) => {
    setNotice(`Draft saved as revision ${saved.revision}. Newer edits are not saved.`);
    refresh();
  };

  const failure = drafts.isError
    ? classifyCollectionError(drafts.error, { mutation: false, online })
    : null;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        {authoring ? 'Fee drafts and versions' : 'Publish fee versions'}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {authoring
          ? 'Prepare a fee as a draft, then publish it as a frozen version. Only a published version can be used to issue invoices.'
          : 'Review a prepared fee draft and publish it as a frozen version. You cannot publish a draft you prepared.'}
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Box role="status" aria-live="polite" sx={{ minHeight: 24, mb: 1 }}>
        {notice}
      </Box>

      {failure && (
        <CollectionFailureNotice failure={failure} onRetry={() => void drafts.refetch()} />
      )}

      {(!failure || mode.kind !== 'view') && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '320px 1fr' } }}>
          <Paper variant="outlined" component="nav" aria-label="Fee drafts" sx={{ p: 1 }}>
            {authoring && (
              <Button
                variant="outlined"
                fullWidth
                disabled={!online}
                onClick={() =>
                  void guardedLeave(async () => {
                    setMode({ kind: 'create' });
                    setNotice(null);
                  })
                }
                sx={{ ...TARGET_SX, mb: 1 }}
              >
                New fee draft
              </Button>
            )}
            {drafts.isPending && <CollectionLoading label="Loading fee drafts" />}
            {drafts.isSuccess && rows.length === 0 && (
              <CollectionEmpty title="No fee drafts yet">
                {authoring ? 'Start with a new fee draft.' : 'A prepared fee draft appears here.'}
              </CollectionEmpty>
            )}
            {rows.length > 0 && (
              <List dense>
                {rows.map((d) => (
                  <ListItem key={d.id} disablePadding>
                    <ListItemButton
                      selected={d.id === selectedId}
                      aria-current={d.id === selectedId ? 'true' : undefined}
                      onClick={() =>
                        void guardedLeave(async () => {
                          setSelectedId(d.id);
                          setMode({ kind: 'view' });
                          setNotice(null);
                        })
                      }
                      sx={{ minHeight: 48 }}
                    >
                      <ListItemText primary={d.name} secondary={rowSecondary(d)} />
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

          <Paper
            variant="outlined"
            component="section"
            aria-label="Selected fee draft"
            sx={{ p: 2 }}
          >
            {mode.kind === 'create' && (
              <FeeDraftEditor
                draft={null}
                onSaved={onSaved}
                onSavedWithNewerInput={onSavedWithNewerInput}
                onCancel={() => setMode({ kind: 'view' })}
              />
            )}
            {mode.kind === 'edit' && (
              <FeeDraftEditor
                key={mode.draft.id}
                draft={mode.draft}
                onSaved={onSaved}
                onSavedWithNewerInput={onSavedWithNewerInput}
                onCancel={() => setMode({ kind: 'view' })}
              />
            )}
            {mode.kind !== 'create' && !editing && selected === null && (
              <CollectionEmpty title="Choose a draft">
                Select a fee draft to see its scope and versions.
              </CollectionEmpty>
            )}
            {mode.kind !== 'create' && !editing && selected !== null && (
              <>
                <FeeDraftScopeSummary draft={selected} />
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {authoring && (
                    <Button
                      variant="outlined"
                      disabled={!online || selected.status !== 'draft'}
                      onClick={() => setMode({ kind: 'edit', draft: selected })}
                      sx={TARGET_SX}
                    >
                      Edit draft
                    </Button>
                  )}
                  <Button
                    variant="contained"
                    disabled={!online || selected.status !== 'draft'}
                    onClick={() => setPublishOpen(true)}
                    sx={TARGET_SX}
                  >
                    Publish version
                  </Button>
                </Box>
                <FeeVersionHistory draft={selected} />
                <FeePublishDialog
                  key={`${selected.id}:${selected.revision}`}
                  draft={selected}
                  open={publishOpen}
                  onClose={() => {
                    setPublishOpen(false);
                    refresh();
                  }}
                  onPublished={(version) => {
                    setPublishOpen(false);
                    setNotice(`Version ${version.version_no ?? '—'} published and frozen.`);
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
