/**
 * US-88.9 / FR-021: pick the drafts of the next catalogue, review each one,
 * see the closure diff and publish it atomically. Items and what they need
 * come from the server. A review holds for the version it was given to: a
 * newer version of an item is unreviewed again. The server refuses a
 * publisher who authored a draft in the manifest.
 */
import { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, Typography,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { publishCatalogueClosure, type CatalogueManifestItem } from '@/lib/api/tertiary-staff';
import type { StaffChoice } from '@/lib/api/tertiary-staff-choices';
import { ChoicesPicker } from './ChoicePicker';
import { closureDiff, itemLabel } from './catalogue-closure';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';
import { useStaffChoices } from './useStaffChoices';

interface Props {
  organizationId: string;
  online: boolean;
}

const keyOf = (c: StaffChoice) => `${c.kind}:${c.id}`;
const versionOf = (c: StaffChoice) => `${keyOf(c)}@${c.version}`;
const manifestItem = (c: StaffChoice, reviewed: string[]): CatalogueManifestItem => ({
  kind: c.kind ?? 'course', id: c.id, reviewed: reviewed.includes(versionOf(c)), depends_on: c.depends_on ?? [],
});

export function CatalogueManifestPanel({ organizationId, online }: Props) {
  const choices = useStaffChoices('catalogue-items', organizationId, {}, online);
  const [picked, setPicked] = useState<string[]>([]);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  // A person never publishes their own draft, so theirs are counted, not offered.
  const mine = choices.items.filter((c) => c.drafted_by_you).length;
  const open = choices.items.filter((c) => !c.drafted_by_you);
  const chosen = open.filter((c) => picked.includes(keyOf(c)));
  const items = chosen.map((c) => manifestItem(c, reviewed));
  const diff = closureDiff(items);
  const action = useStaffAction(publishCatalogueClosure, JSON.stringify(chosen.map((c) => [versionOf(c), reviewed.includes(versionOf(c))])));

  const pick = (keys: string[]) => { setPicked(keys); setPage(0); };
  const review = (choice: StaffChoice, on: boolean) =>
    setReviewed((prev) => (on ? [...prev, versionOf(choice)] : prev.filter((v) => v !== versionOf(choice))));

  const publish = async () => {
    if (!diff.closed || !online) return;
    await action.run({ organization_id: organizationId, items });
  };

  const start = page * rowsPerPage;
  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        The published catalogue replaces the current one, so include everything that stays on offer.
      </Typography>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
        <ChoicesPicker id="manifest-items" label="Drafts to publish" value={picked} onChange={pick}
          empty="No draft by another person is waiting."
          choices={{ ...choices, items: open.map((c) => ({ ...c, id: keyOf(c), label: `${c.kind}: ${c.label}` })) }} />
        <Button variant="outlined" disabled={open.length === 0} onClick={() => pick(open.map(keyOf))}
          sx={{ minHeight: 44, whiteSpace: 'nowrap' }}>
          Add all
        </Button>
      </Stack>
      {mine > 0 ? (
        <Alert severity="info" data-testid="own-drafts">
          {mine} {mine === 1 ? 'item has a version' : 'items have a version'} you wrote. Another publisher has to publish {mine === 1 ? 'it' : 'them'}.
        </Alert>
      ) : null}

      {items.length === 0 ? (
        <Alert severity="info" data-testid="manifest-empty">
          The manifest is empty. Pick the drafts to publish.
        </Alert>
      ) : (
        <TableContainer>
          <Table size="small" aria-label="Manifest items">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Item</TableCell>
                <TableCell scope="col">Depends on</TableCell>
                <TableCell scope="col">Reviewed</TableCell>
                <TableCell scope="col"><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {chosen.slice(start, start + rowsPerPage).map((choice) => {
                const item = manifestItem(choice, reviewed);
                return (
                  <TableRow key={keyOf(choice)}>
                    <TableCell>{item.kind}: {choice.label}</TableCell>
                    <TableCell>{item.depends_on.length ? item.depends_on.join(', ') : '—'}</TableCell>
                    <TableCell>
                      <Checkbox
                        checked={item.reviewed}
                        onChange={(e) => review(choice, e.target.checked)}
                        slotProps={{ input: { 'aria-label': `Reviewed ${itemLabel(item)}` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <Button size="small" onClick={() => pick(picked.filter((k) => k !== keyOf(choice)))} aria-label={`Remove ${itemLabel(item)}`}>Remove</Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <TablePagination component="div" count={items.length} page={page} rowsPerPage={rowsPerPage}
            rowsPerPageOptions={[10, 25, 50, 100]} onPageChange={(_, next) => setPage(next)}
            onRowsPerPageChange={(e) => { setRowsPerPage(Number(e.target.value)); setPage(0); }} />
        </TableContainer>
      )}

      <Box data-testid="closure-diff" aria-live="polite">
        <Typography variant="subtitle2" component="h3" gutterBottom>Closure diff</Typography>
        <Typography variant="body2">
          Will publish {diff.publishable.length} of {items.length} item(s) as one atomic manifest.
        </Typography>
        {diff.unreviewed.length ? <Typography variant="body2" color="warning.main">Not reviewed: {diff.unreviewed.join(', ')}</Typography> : null}
        {diff.duplicates.length ? <Typography variant="body2" color="error">Duplicates: {diff.duplicates.join(', ')}</Typography> : null}
        {diff.selfDependencies.length ? <Typography variant="body2" color="error">Depends on itself: {diff.selfDependencies.join(', ')}</Typography> : null}
        {diff.missingDependencies.map((m) => (
          <Typography key={m.item} variant="body2" color="error">{m.item} needs {m.missing.join(', ')}, which is not in the manifest</Typography>
        ))}
        {diff.tooMany ? <Typography variant="body2" color="error">At most 100 items and 50 dependencies per item.</Typography> : null}
        {diff.closed ? <Typography variant="body2" color="success.main">The manifest is closed and fully reviewed.</Typography> : null}
      </Box>

      <StaffErrorAlert error={action.error} />
      <LiveResult>
        {action.result ? (
          <Alert severity="success" data-testid="catalogue-publish-result">
            {action.result.status === 'replayed' ? 'Already published (same request).' : 'Catalogue published.'} Publication
            version {action.result.publication_version} with {action.result.item_count} item(s).
          </Alert>
        ) : null}
      </LiveResult>
      <Box>
        <Button variant="contained" onClick={() => void publish()} sx={{ minHeight: 44 }}
          disabled={!diff.closed || !online || action.pending}>
          {action.pending ? 'Publishing…' : 'Publish catalogue'}
        </Button>
      </Box>
    </Stack>
  );
}
