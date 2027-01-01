import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { FieldsDialog, type Field, type FieldValues } from '@/components/governed/FieldsDialog';
import { RefusalNotice } from '@/components/governed/refusal';
import { LeaveScreen, type LeaveScreenContext } from './LeaveScreen';
import { appealLeave, askLeave, cancelLeave, readMine, type LeaveRow } from './schoolLeaveApi';

const REQUEST = 'employment.leave.request';
const CANCELLABLE = ['REQUESTED', 'APPROVED', 'PARTLY_APPROVED', 'APPEALED'];
const APPEALABLE = ['REJECTED', 'PARTLY_APPROVED'];

type Open = { act: 'ask' } | { act: 'cancel' | 'appeal'; row: LeaveRow };

function Mine({ scope }: LeaveScreenContext) {
  const key = ['school-leave-mine', scope];
  const query = useQuery({ queryKey: key, queryFn: readMine, retry: false, gcTime: 0 });
  const [open, setOpen] = useState<Open | null>(null);
  const intents = useRef(new Map<string, string>());
  if (query.isError) return <RefusalNotice error={query.error} />;
  if (query.isPending) return <CircularProgress aria-label="Loading" />;
  const mine = query.data;
  const ask: Field[] = [
    {
      name: 'leave_type_code',
      label: 'Kind of leave',
      type: 'select',
      options: mine.balances.map((b) => ({ value: b.leave_type_code, label: b.leave_type_code })),
    },
    { name: 'start_date', label: 'First day', helper: 'YYYY-MM-DD' },
    { name: 'end_date', label: 'Last day', helper: 'YYYY-MM-DD' },
    { name: 'half_day', label: 'Half day', type: 'check' },
    { name: 'reason', label: 'Reason', optional: true, multiline: true },
  ];
  const submit = (values: FieldValues, intentId: string) => {
    if (!open || open.act === 'ask') {
      return askLeave(
        {
          leave_type_code: values.leave_type_code,
          start_date: values.start_date,
          end_date: values.end_date,
          half_day: values.half_day === 'true',
          ...(values.reason ? { reason: values.reason } : {}),
        },
        intentId
      );
    }
    return open.act === 'cancel'
      ? cancelLeave(open.row.id, open.row.version, intentId)
      : appealLeave(
          open.row.id,
          { expected_version: open.row.version, grounds: values.grounds },
          intentId
        );
  };
  return (
    <Stack spacing={2}>
      {!mine.policy_published ? (
        <Alert severity="info">
          Your school has not published a leave policy, so leave cannot be asked for yet.
        </Alert>
      ) : (
        <>
          {mine.balances.map((b) => (
            <Typography key={b.leave_type_code}>
              {b.leave_type_code}: {b.days_left} of {b.days_per_year} days left this year,{' '}
              {b.notice_days} days notice
            </Typography>
          ))}
          <Button variant="contained" onClick={() => setOpen({ act: 'ask' })}>
            Ask for leave
          </Button>
        </>
      )}
      {mine.requests.length === 0 && (
        <Typography color="text.secondary">You have no leave requests.</Typography>
      )}
      {mine.requests.map((row) => (
        <Stack key={row.id} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <Typography>
            {row.leave_type_code} {row.start_date} to {row.end_date} ({row.days} days): {row.state}
          </Typography>
          {CANCELLABLE.includes(row.state) && (
            <Button onClick={() => setOpen({ act: 'cancel', row })}>Cancel leave</Button>
          )}
          {APPEALABLE.includes(row.state) && (
            <Button onClick={() => setOpen({ act: 'appeal', row })}>Appeal</Button>
          )}
        </Stack>
      ))}
      {open && (
        <FieldsDialog
          title={
            open.act === 'ask' ? 'Ask for leave' : open.act === 'cancel' ? 'Cancel leave' : 'Appeal'
          }
          submitLabel={
            open.act === 'ask'
              ? 'Send request'
              : open.act === 'cancel'
                ? 'Confirm cancellation'
                : 'Send appeal'
          }
          fields={
            open.act === 'ask'
              ? ask
              : open.act === 'appeal'
                ? [{ name: 'grounds', label: 'Grounds', multiline: true }]
                : []
          }
          intents={intents.current}
          // The act and the row are part of the content one intent stands for.
          invalidate={open.act === 'ask' ? [...key, open.act] : [...key, open.act, open.row.id]}
          onClose={() => setOpen(null)}
          onSubmit={async (values, intentId) => {
            await submit(values, intentId);
            await query.refetch();
          }}
        />
      )}
    </Stack>
  );
}

export default function MyLeavePage() {
  return (
    <LeaveScreen title="My leave" needs={[REQUEST]}>
      {(context) => <Mine {...context} />}
    </LeaveScreen>
  );
}
