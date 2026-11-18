/**
 * Seating (feature 87, US-87.5 and US-87.8).
 *
 * Exact per-candidate seat reservations plus proposed versus published
 * seating plans with a human publish step and a diff against the prior
 * version. Staff-only and online-only.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyMessage, OnlineOnlyNotice } from './shared/ScheduleStates';
import { PeriodSelect } from './shared/PeriodSelect';
import { SlotSelect } from './shared/SlotSelect';
import { SeatReservationsPanel } from './SeatReservationsPanel';
import { SeatPlanPanel } from './SeatPlanPanel';

export default function SeatingPlansPage() {
  const [periodId, setPeriodId] = useState('');
  const [slotId, setSlotId] = useState('');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Exam seating"
        description="Reserve exact seats per candidate and review, compare and publish seating plans."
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
      </Stack>
      {!periodId || !slotId ? (
        <EmptyMessage>Choose an exam period and slot to manage its seating.</EmptyMessage>
      ) : (
        <>
          <SeatReservationsPanel key={`seats-${slotId}`} periodId={periodId} slotId={slotId} />
          <SeatPlanPanel key={`plans-${slotId}`} slotId={slotId} />
        </>
      )}
    </Box>
  );
}
