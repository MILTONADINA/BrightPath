import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Stack, Typography } from '@mui/material';
import { FieldsDialog, type Field } from '@/components/governed/FieldsDialog';
import { GovernedPager } from '@/components/governed/GovernedPager';
import { LeaveScreen, type LeaveScreenContext } from './LeaveScreen';
import { decideLeave, readPending, type PendingLeave } from './schoolLeaveApi';

const DECIDE = 'employment.leave.decide';

const FIELDS: Field[] = [
  {
    name: 'outcome',
    label: 'Decision',
    type: 'select',
    options: [
      { value: 'APPROVED', label: 'Approve' },
      { value: 'PARTLY_APPROVED', label: 'Approve part' },
      { value: 'REJECTED', label: 'Refuse' },
    ],
  },
  { name: 'approved_days', label: 'Days approved (part only)', optional: true },
  { name: 'reason', label: 'Reason', multiline: true },
];

function Decisions({ scope }: LeaveScreenContext) {
  const client = useQueryClient();
  const key = ['school-leave-pending', scope];
  const [row, setRow] = useState<PendingLeave | null>(null);
  const intents = useRef(new Map<string, string>());
  return (
    <>
      <GovernedPager
        queryKey={key}
        load={readPending}
        emptyText="No leave request is waiting for you."
        render={(item) => (
          <Stack spacing={0.5}>
            <Typography>
              {item.staff_name}: {item.leave_type_code} {item.start_date} to {item.end_date} (
              {item.days} days)
            </Typography>
            {item.reason && <Typography color="text.secondary">Reason: {item.reason}</Typography>}
            {item.appeal_grounds && (
              <Typography color="text.secondary">Appeal: {item.appeal_grounds}</Typography>
            )}
            <Button onClick={() => setRow(item)}>Decide</Button>
          </Stack>
        )}
      />
      {row && (
        <FieldsDialog
          title={`Decide leave of ${row.staff_name}`}
          submitLabel="Record decision"
          fields={FIELDS}
          intents={intents.current}
          invalidate={[...key, row.id]}
          onClose={() => setRow(null)}
          onSubmit={async (v, intentId) => {
            await decideLeave(
              row.id,
              {
                expected_version: row.version,
                outcome: v.outcome,
                reason: v.reason,
                ...(v.outcome === 'PARTLY_APPROVED' ? { approved_days: v.approved_days } : {}),
              },
              intentId
            );
            await client.invalidateQueries({ queryKey: key });
          }}
        />
      )}
    </>
  );
}

export default function LeaveDecisionsPage() {
  return (
    <LeaveScreen title="Leave waiting for a decision" needs={[DECIDE]}>
      {(context) => <Decisions {...context} />}
    </LeaveScreen>
  );
}
