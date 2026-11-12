/**
 * US-88.9 / FR-021: review a catalogue manifest, see its closure diff and
 * publish it atomically. Publish is disabled for editors without the
 * publisher capability (presentation only; the server refuses a publisher
 * who authored a draft in the manifest, or any non-publisher).
 */
import { useState, type FormEvent } from 'react';
import {
  Alert, Box, Button, Checkbox, MenuItem, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TablePagination, TableRow, TextField, Typography,
} from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { publishCatalogueClosure, type CatalogueItemKind, type CatalogueManifestItem } from '@/lib/api/tertiary-staff';
import { closureDiff, itemLabel } from './catalogue-closure';
import { KEY_PATTERN, parseKeyList } from './staff-intent';
import { LiveResult, StaffErrorAlert } from './StaffStates';
import { useStaffAction } from './useStaffAction';

interface Props {
  organizationId: string;
  online: boolean;
  canPublish: boolean;
  items: CatalogueManifestItem[];
  onItemsChange: (items: CatalogueManifestItem[]) => void;
}

export function CatalogueManifestPanel({ organizationId, online, canPublish, items, onItemsChange }: Props) {
  const [kind, setKind] = useState<CatalogueItemKind>('course');
  const [key, setKey] = useState('');
  const [deps, setDeps] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const diff = closureDiff(items);
  const action = useStaffAction(publishCatalogueClosure, JSON.stringify(items));
  const addValid = KEY_PATTERN.test(key.trim()) && key.trim().length <= 64;

  const add = (ev: FormEvent) => {
    ev.preventDefault();
    if (!addValid) return;
    onItemsChange([...items, { kind, id: key.trim(), reviewed: false, depends_on: parseKeyList(deps) }]);
    setKey('');
    setDeps('');
  };
  const update = (index: number, patch: Partial<CatalogueManifestItem>) =>
    onItemsChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const remove = (index: number) => onItemsChange(items.filter((_, i) => i !== index));

  const publish = async () => {
    if (!canPublish || !diff.closed || !online) return;
    await action.run({ organization_id: organizationId, items });
  };

  const start = page * rowsPerPage;
  return (
    <Stack spacing={2}>
      <Box component="form" noValidate onSubmit={add} aria-label="Add manifest item">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'flex-start' }}>
          <TextField select id="manifest-kind" label="Kind" value={kind} size="small" sx={{ minWidth: 140 }}
            onChange={(e) => setKind(e.target.value as CatalogueItemKind)}>
            <MenuItem value="course">Course</MenuItem>
            <MenuItem value="programme">Programme</MenuItem>
          </TextField>
          <TextField id="manifest-key" label="Key" value={key} onChange={(e) => setKey(e.target.value)} size="small" fullWidth />
          <TextField id="manifest-deps" label="Depends on (keys)" value={deps} onChange={(e) => setDeps(e.target.value)} size="small" fullWidth />
          <Button type="submit" variant="outlined" disabled={!addValid} sx={{ minHeight: 44, whiteSpace: 'nowrap' }}>
            Add item
          </Button>
        </Stack>
      </Box>

      {items.length === 0 ? (
        <Alert severity="info" data-testid="manifest-empty">
          The manifest is empty. Save draft versions above or add reviewed items by key.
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
              {items.slice(start, start + rowsPerPage).map((item, offset) => {
                const index = start + offset;
                return (
                  <TableRow key={`${itemLabel(item)}-${index}`}>
                    <TableCell>{itemLabel(item)}</TableCell>
                    <TableCell>{item.depends_on.length ? item.depends_on.join(', ') : '—'}</TableCell>
                    <TableCell>
                      <Checkbox
                        checked={item.reviewed}
                        onChange={(e) => update(index, { reviewed: e.target.checked })}
                        slotProps={{ input: { 'aria-label': `Reviewed ${itemLabel(item)}` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <Button size="small" onClick={() => remove(index)} aria-label={`Remove ${itemLabel(item)}`}>Remove</Button>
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

      {!canPublish ? (
        <Alert severity="info" data-testid="publisher-required">
          Publishing needs the catalogue publisher capability, which is separate from editing drafts.
        </Alert>
      ) : null}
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
          disabled={!canPublish || !diff.closed || !online || action.pending}>
          {action.pending ? 'Publishing…' : 'Publish catalogue'}
        </Button>
      </Box>
    </Stack>
  );
}
