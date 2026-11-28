/**
 * FR-006 desk reservations (POST /library/allocation-reservations and
 * :id/cancel, FR-019). The hold period comes from the school's published policy;
 * the desk sends none. Reservations made in this session are confirmed here,
 * and every active reservation in the school is listed below the form
 * (DeskActiveReservations) where it can be cancelled.
 */
import { useRef, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLibraryIntent } from '@/hooks/useLibraryIntent';
import { useCancelLibraryReservation, useReserveLibraryAllocation } from '@/hooks/useLibraryCirculationDesk';
import type { LibraryCopy, LibraryLicence } from '@/lib/api/library/copies-licences';
import type { LibraryBorrowerInput, LibraryReservation } from '@/lib/api/library/circulation-desk';
import { classifyLibraryError, formatLibraryInstant } from '@/lib/api/library/library-request';
import { DeskBorrowerFields } from './DeskBorrowerFields';
import { EMPTY_BORROWER, isReference } from './DeskBorrowerFields.helpers';
import { DESK_CONFLICT_TEXT } from './DeskCheckoutPanel';
import { DeskActiveReservations } from './DeskActiveReservations';
import { LibraryFailureMessage, LibraryOutcome } from './LibraryViewStates';
import { LIBRARY_TARGET_SX, LIBRARY_WRAP_SX } from './LibraryViewStates.helpers';

interface MadeReservation extends LibraryReservation {
  label: string;
  cancelled: boolean;
}

export function DeskReservationPanel(props: { copies: LibraryCopy[]; licences: LibraryLicence[] }) {
  const online = useOnlineStatus();
  const intent = useLibraryIntent();
  const cancelIntent = useLibraryIntent();
  const reserve = useReserveLibraryAllocation();
  const cancel = useCancelLibraryReservation();
  const [kind, setKind] = useState<'copy' | 'licence'>('copy');
  const [resourceId, setResourceId] = useState('');
  const [borrower, setBorrower] = useState<LibraryBorrowerInput>(EMPTY_BORROWER);
  const [made, setMade] = useState<MadeReservation[]>([]);
  const cancelTarget = useRef<string | null>(null);
  const options =
    kind === 'copy'
      ? props.copies.map((c) => ({ id: c.id, label: c.copy_identifier }))
      : props.licences.map((l) => ({ id: l.id, label: l.entitlement_ref }));
  const chosen = options.find((o) => o.id === resourceId) ?? null;
  const failure = reserve.error ? classifyLibraryError(reserve.error, online) : null;
  const cancelFailure = cancel.error ? classifyLibraryError(cancel.error, online) : null;
  const ready = chosen !== null && isReference(borrower.borrower_id);

  const changed = () => {
    intent.renew();
    reserve.reset();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!chosen || !ready) return;
    reserve.mutate(
      { input: { ...borrower, borrower_id: borrower.borrower_id.trim(), resource_kind: kind, resource_id: chosen.id }, intentId: intent.take() },
      {
        onSuccess: (reservation) => {
          intent.renew();
          setMade((list) => [{ ...reservation, label: chosen.label, cancelled: false }, ...list]);
        },
      },
    );
  };
  const cancelOne = (target: MadeReservation) => {
    // One intent per reservation: a retry of the same cancel reuses it.
    if (cancelTarget.current !== target.id) cancelIntent.renew();
    cancelTarget.current = target.id;
    cancel.mutate(
      { id: target.id, intentId: cancelIntent.take() },
      {
        onSuccess: () => {
          cancelIntent.renew();
          setMade((list) => list.map((r) => (r.id === target.id ? { ...r, cancelled: true } : r)));
        },
      },
    );
  };

  return (
    <Box component="section" aria-labelledby="desk-reserve-heading" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="desk-reserve-heading" component="h2" variant="h6">
        Reservations
      </Typography>
      <Stack component="form" spacing={2} onSubmit={submit} noValidate>
        <TextField
          select
          label="Reserve"
          value={kind}
          onChange={(e) => {
            changed();
            setResourceId('');
            setKind(e.target.value as 'copy' | 'licence');
          }}
        >
          <MenuItem value="copy">A physical copy</MenuItem>
          <MenuItem value="licence">A digital licence seat</MenuItem>
        </TextField>
        <TextField
          select
          label={kind === 'copy' ? 'Copy' : 'Licence'}
          value={resourceId}
          onChange={(e) => {
            changed();
            setResourceId(e.target.value);
          }}
          helperText={options.length === 0 ? 'Nothing is loaded on this screen to reserve.' : undefined}
        >
          {options.map((o) => (
            <MenuItem key={o.id} value={o.id} sx={LIBRARY_WRAP_SX}>
              {o.label}
            </MenuItem>
          ))}
        </TextField>
        <DeskBorrowerFields
          value={borrower}
          onChange={(value) => {
            changed();
            setBorrower(value);
          }}
        />
        <Button type="submit" variant="contained" sx={{ ...LIBRARY_TARGET_SX, alignSelf: 'flex-start' }} disabled={!online || !ready || reserve.isPending}>
          {reserve.isPending ? 'Reserving' : 'Reserve'}
        </Button>
      </Stack>
      {failure && (
        <LibraryFailureMessage
          failure={failure}
          copy={{
            conflict: DESK_CONFLICT_TEXT,
            rejected: 'No reservation policy is published for your school yet. Ask an administrator to publish one.',
            notFound: 'We could not find that item in your school, or the licence has expired.',
          }}
        />
      )}
      {cancelFailure && (
        <LibraryFailureMessage failure={cancelFailure} copy={{ conflict: 'This reservation is no longer active. Nothing changed.' }} />
      )}
      {made.length > 0 && (
        <Box component="ul" aria-label="Reservations made at this desk" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1 }}>
          {made.map((r) => (
            <Box component="li" key={r.id}>
              <LibraryOutcome tone="success" title={r.cancelled ? 'Reservation cancelled' : 'Reservation made'}>
                <Typography component="span" sx={{ display: 'block', ...LIBRARY_WRAP_SX }}>
                  {r.label}
                </Typography>
                {!r.cancelled && r.expiry_date && (
                  <Typography component="span" sx={{ display: 'block' }}>
                    {`Held until ${formatLibraryInstant(r.expiry_date)}`}
                  </Typography>
                )}
                {!r.cancelled && (
                  <Button
                    variant="outlined"
                    sx={{ ...LIBRARY_TARGET_SX, mt: 1 }}
                    disabled={!online || cancel.isPending}
                    aria-label={`Cancel reservation for ${r.label}`}
                    onClick={() => cancelOne(r)}
                  >
                    Cancel reservation
                  </Button>
                )}
              </LibraryOutcome>
            </Box>
          ))}
        </Box>
      )}
      <DeskActiveReservations
        labels={new Map([
          ...props.copies.map((c) => [c.id, c.copy_identifier] as [string, string]),
          ...props.licences.map((l) => [l.id, l.entitlement_ref] as [string, string]),
        ])}
      />
    </Box>
  );
}
