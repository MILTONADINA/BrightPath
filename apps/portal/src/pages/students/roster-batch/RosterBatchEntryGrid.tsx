/**
 * Typed / pasted roster grid (FR-006): minimum data only, no file input and no
 * drag-and-drop. Rows live only in this tab's memory (online-only profile).
 * The grid is paged so a 1,500-row draft stays usable on low-end devices.
 */
import { useState } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { LEARNER_BATCH_MAX_ITEMS, LEARNER_BATCH_PAGE_SIZES, type RosterCohortOption } from '@/lib/api/learner-batches';
import { cohortLabel, newRosterRow, parseRosterPaste, type RosterDraftRow, type RosterFinding } from './roster-batch-model';
import { RosterBatchFindings } from './RosterBatchFindings';
import type { RosterBatchT } from './roster-batch.strings';

interface Props {
  rows: RosterDraftRow[];
  onRowsChange: (rows: RosterDraftRow[]) => void;
  cohorts: RosterCohortOption[];
  disabled: boolean;
  t: RosterBatchT;
  pasteBuffer?: { value: string; onChange: (value: string) => void };
}

const cellInputSx = { '& .MuiInputBase-root': { minBlockSize: 48 }, minInlineSize: 120 } as const;
const targetSx = { minBlockSize: 48, minInlineSize: 48 } as const;

export function RosterBatchEntryGrid({ rows, onRowsChange, cohorts, disabled, t, pasteBuffer }: Props) {
  const [localPaste, setLocalPaste] = useState('');
  const paste = pasteBuffer?.value ?? localPaste;
  const setPaste = pasteBuffer?.onChange ?? setLocalPaste;
  useUnsavedDraft(pasteBuffer ? '' : paste);
  const leave = useGuardedLeave();
  const [pasteFindings, setPasteFindings] = useState<RosterFinding[]>([]);
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState<number>(25);

  const update = (key: string, patch: Partial<RosterDraftRow>) =>
    onRowsChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const addPasted = () => {
    const parsed = parseRosterPaste(paste, cohorts);
    setPasteFindings(parsed.findings);
    if (parsed.rows.length > 0) {
      onRowsChange([...rows, ...parsed.rows]);
      setPaste('');
    }
  };

  const visible = rows.slice(page * perPage, page * perPage + perPage);

  return (
    <Stack spacing={2}>
      <TextField
        label={t('pasteLabel')}
        helperText={t('pasteHelp')}
        value={paste}
        onChange={(e) => setPaste(e.target.value)}
        multiline
        minRows={4}
        disabled={disabled}
        id="roster-batch-paste"
        inputProps={{ spellCheck: false }}
      />
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        <Button variant="outlined" onClick={addPasted} disabled={disabled || !paste.trim()} sx={targetSx}>
          {t('pasteAction')}
        </Button>
        <Button
          variant="outlined"
          startIcon={<AddOutlined />}
          onClick={() => onRowsChange([...rows, newRosterRow()])}
          disabled={disabled || rows.length >= LEARNER_BATCH_MAX_ITEMS}
          sx={targetSx}
        >
          {t('addRow')}
        </Button>
        <Button color="inherit" onClick={() => { void leave(async () => onRowsChange([])); }} disabled={disabled || rows.length === 0} sx={targetSx}>
          {t('clearRows')}
        </Button>
        <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center', marginInlineStart: 'auto' }} aria-live="polite">
          {t('rowCount', { count: rows.length, max: LEARNER_BATCH_MAX_ITEMS })}
        </Typography>
      </Stack>
      <RosterBatchFindings findings={pasteFindings} t={t} />
      {rows.length > 0 && (
        <Box>
          <TableContainer sx={{ overflowX: 'auto', maxInlineSize: '100%' }}>
            <Table size="small" aria-label={t('gridLabel')}>
              <TableHead>
                <TableRow>
                  <TableCell scope="col">{t('colRow')}</TableCell>
                  <TableCell scope="col">{t('colLearnerNumber')}</TableCell>
                  <TableCell scope="col">{t('colFirstName')}</TableCell>
                  <TableCell scope="col">{t('colLastName')}</TableCell>
                  <TableCell scope="col">{t('colCohort')}</TableCell>
                  <TableCell scope="col">{t('colStatus')}</TableCell>
                  <TableCell scope="col">{t('colActions')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row, i) => {
                  const n = page * perPage + i + 1;
                  return (
                    <TableRow key={row.key}>
                      <TableCell>{n}</TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          value={row.learner_number}
                          onChange={(e) => update(row.key, { learner_number: e.target.value })}
                          disabled={disabled}
                          inputProps={{ 'aria-label': `${t('colLearnerNumber')} ${n}`, maxLength: 100 }}
                          sx={cellInputSx}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          value={row.first_name}
                          onChange={(e) => update(row.key, { first_name: e.target.value })}
                          disabled={disabled}
                          inputProps={{ 'aria-label': `${t('colFirstName')} ${n}`, maxLength: 100 }}
                          sx={cellInputSx}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          value={row.last_name}
                          onChange={(e) => update(row.key, { last_name: e.target.value })}
                          disabled={disabled}
                          inputProps={{ 'aria-label': `${t('colLastName')} ${n}`, maxLength: 100 }}
                          sx={cellInputSx}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          value={row.cohort_id}
                          onChange={(e) => update(row.key, { cohort_id: e.target.value, cohort_text: '' })}
                          disabled={disabled}
                          inputProps={{ 'aria-label': `${t('colCohort')} ${n}` }}
                          sx={{ ...cellInputSx, minInlineSize: 160 }}
                        >
                          {cohorts.map((c) => (
                            <MenuItem key={c.id} value={c.id}>
                              {cohortLabel(c)}
                            </MenuItem>
                          ))}
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <TextField
                          select
                          size="small"
                          value={row.status.trim().toLowerCase() === 'enrolled' ? 'enrolled' : ''}
                          onChange={() => update(row.key, { status: 'enrolled' })}
                          disabled={disabled}
                          inputProps={{ 'aria-label': `${t('colStatus')} ${n}` }}
                          sx={cellInputSx}
                        >
                          <MenuItem value="enrolled">{t('statusEnrolled')}</MenuItem>
                        </TextField>
                      </TableCell>
                      <TableCell>
                        <IconButton
                          aria-label={t('removeRow', { row: n })}
                          onClick={() => { void leave(async () => onRowsChange(rows.filter((r) => r.key !== row.key))); }}
                          disabled={disabled}
                          sx={targetSx}
                        >
                          <DeleteOutline />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={rows.length}
            page={Math.min(page, Math.max(0, Math.ceil(rows.length / perPage) - 1))}
            onPageChange={(_, next) => setPage(next)}
            rowsPerPage={perPage}
            rowsPerPageOptions={[...LEARNER_BATCH_PAGE_SIZES]}
            onRowsPerPageChange={(e) => {
              setPerPage(Number(e.target.value));
              setPage(0);
            }}
            labelRowsPerPage={t('rowsPerPage')}
            sx={{ '& .MuiTablePagination-actions button': targetSx }}
          />
        </Box>
      )}
      {rows.length > LEARNER_BATCH_MAX_ITEMS && (
        <Alert severity="error" role="alert">
          {t('tooManyRows', { max: LEARNER_BATCH_MAX_ITEMS })}{' '}
          {t('removeExtraRows', { extra: rows.length - LEARNER_BATCH_MAX_ITEMS })}
        </Alert>
      )}
    </Stack>
  );
}
