/**
 * Invigilators (feature 87, US-87.5 and US-87.8).
 *
 * Assignment lifecycle (offered, assigned, confirmed, declined, replaced,
 * cancelled; corrections are recorded as their own transitions) with the
 * acknowledgment state, plus operational accommodation chips only.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import { PageHeader } from '@/components/shared/PageHeader';
import {
  INVIGILATOR_STATES,
  listInvigilators,
  type InvigilatorRow,
  type InvigilatorState,
} from '@/lib/api/tertiary-exams-schedule';
import { EmptyMessage, ErrorPanel, LoadingRows, OnlineOnlyNotice, StatusChip, type Tone } from './shared/ScheduleStates';
import { PeriodSelect } from './shared/PeriodSelect';
import { SlotSelect } from './shared/SlotSelect';
import { usePagedRows } from './shared/usePagedRows';
import { useOnline } from './shared/useOnline';
import { InvigilatorActionsDialog } from './InvigilatorActionsDialog';
import { AccommodationChips } from './AccommodationChips';

const STATE_TONE: Record<string, Tone> = {
  offered: 'pending',
  assigned: 'pending',
  confirmed: 'ok',
  declined: 'blocked',
  replaced: 'unknown',
  cancelled: 'blocked',
};

function stateLabel(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default function InvigilatorsPage() {
  const online = useOnline();
  const [periodId, setPeriodId] = useState('');
  const [slotId, setSlotId] = useState('');
  const [status, setStatus] = useState<InvigilatorState | ''>('');
  const [active, setActive] = useState<InvigilatorRow | null>(null);
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set());

  const listKey = ['tertiary-exams-schedule', 'invigilators', slotId, status] as const;
  const list = useQuery({
    queryKey: listKey,
    queryFn: () => listInvigilators(slotId || undefined, status || undefined),
    enabled: Boolean(slotId),
  });
  const { visible, pager } = usePagedRows(list.data);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Invigilators"
        description="Offer, assign, confirm, replace or cancel invigilator assignments for an exam slot."
      />
      <OnlineOnlyNotice />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
        <PeriodSelect
          value={periodId}
          onChange={(id) => {
            setPeriodId(id);
            setSlotId('');
          }}
        />
        <SlotSelect periodId={periodId} value={slotId} onChange={setSlotId} />
        <TextField
          select
          size="small"
          label="State"
          value={status}
          onChange={(e) => setStatus(e.target.value as InvigilatorState | '')}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">All states</MenuItem>
          {INVIGILATOR_STATES.map((s) => (
            <MenuItem key={s} value={s}>
              {stateLabel(s)}
            </MenuItem>
          ))}
        </TextField>
      </Stack>

      {!slotId ? (
        <EmptyMessage>Choose an exam period and slot to see its invigilators.</EmptyMessage>
      ) : list.isLoading ? (
        <LoadingRows label="Loading invigilators" />
      ) : list.error ? (
        <ErrorPanel error={list.error} context="invigilator list" onRetry={() => { void list.refetch(); }} />
      ) : (list.data ?? []).length === 0 ? (
        <EmptyMessage>No invigilator assignments for this slot.</EmptyMessage>
      ) : (
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table size="small" aria-label="Invigilator assignments">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Invigilator</TableCell>
                <TableCell scope="col">Venue</TableCell>
                <TableCell scope="col">State</TableCell>
                <TableCell scope="col">Version</TableCell>
                <TableCell scope="col">Acknowledgment</TableCell>
                <TableCell scope="col">Last change</TableCell>
                <TableCell scope="col">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.staff_name ?? 'Name not available'}</TableCell>
                  <TableCell>{r.venue_name ?? 'No venue'}</TableCell>
                  <TableCell>
                    <StatusChip label={stateLabel(r.lifecycle_status)} tone={STATE_TONE[r.lifecycle_status] ?? 'unknown'} />
                  </TableCell>
                  <TableCell>{r.lifecycle_version}</TableCell>
                  <TableCell>
                    {acknowledged.has(r.id) ? (
                      <StatusChip label="Acknowledged (recorded now)" tone="ok" />
                    ) : (
                      <StatusChip label="Not shown here" tone="unknown" />
                    )}
                  </TableCell>
                  <TableCell>{new Date(r.updated_at).toLocaleString()}</TableCell>
                  <TableCell>
                    <Button size="small" variant="outlined" disabled={!online} onClick={() => setActive(r)}>
                      Actions
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pager}
        </Paper>
      )}

      {slotId ? <AccommodationChips key={slotId} slotId={slotId} /> : null}

      <InvigilatorActionsDialog
        row={active}
        listKey={listKey}
        onClose={() => setActive(null)}
        onAcknowledged={(row) => setAcknowledged((prev) => new Set(prev).add(row.id))}
      />
    </Box>
  );
}
