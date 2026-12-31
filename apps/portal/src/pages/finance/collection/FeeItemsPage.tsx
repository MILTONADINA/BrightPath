/**
 * Fee items (feature 19 FR-014, BP-FEE-ITEM-001). Lists every fee item
 * version in the finance preparer's scope (GET /finance/fee-items, keyset
 * pages), creates version 1 of a new item and supersedes the current version
 * with the next one. A superseded version stays listed and read-only, so the
 * prior interpretation is visible. Online-only: nothing is queued, cached to
 * storage or replayed; the server decides scope, overlap and version checks.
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
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { listFeeItems } from './fee-item-api';
import type { FeeItem } from './fee-item-types';
import { FeeItemEditor } from './FeeItemEditor';
import { FeeReplacementDialog, type ReplacementStart } from './FeeReplacementDialog';

const ITEMS_KEY = ['finance-collection', 'fee-items'] as const;

type Mode = 'view' | 'create' | 'supersede';

const statusLabel = (item: FeeItem) => (item.status === 'current' ? 'Current' : 'Superseded');
const rowSecondary = (item: FeeItem) =>
  `Version ${item.version} · ${statusLabel(item)} · ${item.currency} ${item.amount}`;

function ItemDetails({ item }: { item: FeeItem }) {
  const rows: Array<[string, string]> = [
    ['Fee item ID', item.id],
    ['Version', String(item.version)],
    ['Status', statusLabel(item)],
    ['Category', item.category],
    ['Amount', `${item.currency} ${item.amount}`],
    [
      'Due rule',
      `${item.due_rule === 'day_of_month' ? 'Day of the month' : 'Days after issue'} ${item.due_offset}`,
    ],
    ['School', item.organization_id],
    ['Academic year', item.academic_year_id],
    ['Term', item.term_id ?? 'Whole year'],
    ['Grade level', item.cohort_grade_level_id],
  ];
  return (
    <Box
      component="dl"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'max-content 1fr',
        columnGap: 2,
        rowGap: 0.5,
        m: 0,
        mb: 2,
      }}
    >
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ fontWeight: 600 }}>
            {label}
          </Box>
          <Box component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export default function FeeItemsPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const guardedLeave = useGuardedLeave();
  const [editingItem, setEditingItem] = useState<FeeItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [notice, setNotice] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<ReplacementStart | null>(null);
  // The version just saved, shown even when its id sorts onto a page not loaded yet.
  const [lastSaved, setLastSaved] = useState<FeeItem | null>(null);

  const items = useInfiniteQuery({
    queryKey: ITEMS_KEY,
    queryFn: ({ pageParam }) => listFeeItems(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.complete ? null : last.next_cursor),
    retry: false,
  });

  const rows = items.data?.pages.flatMap((p) => p.data) ?? [];
  const selected =
    rows.find((row) => row.id === selectedId) ?? (lastSaved?.id === selectedId ? lastSaved : null);
  const superseding = mode === 'supersede' && editingItem !== null;
  const failure = items.isError
    ? classifyCollectionError(items.error, { mutation: false, online })
    : null;

  const onSaved = (saved: FeeItem) => {
    setLastSaved(saved);
    setSelectedId(saved.id);
    setMode('view');
    setNotice(
      saved.version === 1
        ? 'Fee item saved as version 1.'
        : `Version ${saved.version} saved; version ${saved.version - 1} is superseded.`
    );
    void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
  };

  const onSavedWithNewerInput = (saved: FeeItem) => {
    setNotice(`Fee item saved as version ${saved.version}. Newer edits are not saved.`);
    void queryClient.invalidateQueries({ queryKey: ITEMS_KEY });
  };

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Fee items
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Set one fee with its exact amount, currency, learners and due rule. To change it, supersede
        it with a new version; earlier versions and issued invoices keep their meaning.
      </Typography>
      <CollectionOfflineBanner online={online} />
      {replacing && (
        <FeeReplacementDialog
          title="This fee replaces…"
          start={replacing}
          onClose={(saved) => {
            setReplacing(null);
            if (saved) setNotice('Replacement recorded.');
          }}
        />
      )}
      <Box role="status" aria-live="polite" sx={{ minHeight: 24, mb: 1 }}>
        {notice}
      </Box>

      {failure && (
        <CollectionFailureNotice failure={failure} onRetry={() => void items.refetch()} />
      )}

      {(!failure || mode !== 'view') && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '340px 1fr' } }}>
          <Paper variant="outlined" component="nav" aria-label="Fee items" sx={{ p: 1 }}>
            <Button
              variant="outlined"
              fullWidth
              disabled={!online}
              onClick={() =>
                void guardedLeave(async () => {
                  setMode('create');
                  setNotice(null);
                })
              }
              sx={{ ...TARGET_SX, mb: 1 }}
            >
              New fee item
            </Button>
            <Button fullWidth disabled={!online} onClick={() => setReplacing({})} sx={{ ...TARGET_SX, mb: 1 }}>
              Record that a fee replaces another
            </Button>
            {items.isPending && <CollectionLoading label="Loading fee items" />}
            {items.isSuccess && rows.length === 0 && (
              <CollectionEmpty title="No fee items yet">Start with a new fee item.</CollectionEmpty>
            )}
            {rows.length > 0 && (
              <List dense>
                {rows.map((row) => (
                  <ListItem key={row.id} disablePadding>
                    <ListItemButton
                      selected={row.id === selectedId}
                      aria-current={row.id === selectedId ? 'true' : undefined}
                      onClick={() =>
                        void guardedLeave(async () => {
                          setSelectedId(row.id);
                          setMode('view');
                          setNotice(null);
                        })
                      }
                      sx={{ minHeight: 48 }}
                    >
                      <ListItemText primary={row.name} secondary={rowSecondary(row)} />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            )}
            {items.hasNextPage && (
              <Button
                fullWidth
                onClick={() => void items.fetchNextPage()}
                disabled={items.isFetchingNextPage}
                sx={TARGET_SX}
              >
                Show more fee items
              </Button>
            )}
          </Paper>

          <Paper
            variant="outlined"
            component="section"
            aria-label="Selected fee item"
            sx={{ p: 2 }}
          >
            {mode === 'create' && (
              <FeeItemEditor
                item={null}
                onSaved={onSaved}
                onSavedWithNewerInput={onSavedWithNewerInput}
                onCancel={() => setMode('view')}
              />
            )}
            {superseding && editingItem && (
              <FeeItemEditor
                key={editingItem.id}
                item={editingItem}
                onSaved={onSaved}
                onSavedWithNewerInput={onSavedWithNewerInput}
                onCancel={() => setMode('view')}
              />
            )}
            {mode !== 'create' && !superseding && selected === null && (
              <CollectionEmpty title="Choose a fee item">
                Select a fee item to see its versions.
              </CollectionEmpty>
            )}
            {mode !== 'create' && !superseding && selected !== null && (
              <>
                <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
                  {selected.name}
                </Typography>
                <ItemDetails item={selected} />
                <Button
                  variant="contained"
                  disabled={!online || selected.status !== 'current'}
                  onClick={() => {
                    setEditingItem(selected);
                    setMode('supersede');
                    setNotice(null);
                  }}
                  sx={TARGET_SX}
                >
                  Supersede with a new version
                </Button>
                <Button
                  disabled={!online || selected.status !== 'current'}
                  onClick={() => setReplacing({
                    school: selected.organization_id,
                    year: selected.academic_year_id,
                    fee: { kind: 'item', id: selected.id },
                  })}
                  sx={{ ...TARGET_SX, ml: 1 }}
                >
                  This fee replaces…
                </Button>
              </>
            )}
          </Paper>
        </Box>
      )}
    </Box>
  );
}
