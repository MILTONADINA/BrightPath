import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, NativeSelect, Stack, TextField } from '@mui/material';
import { usePurchasingWrite } from '../../finance/purchases/use-purchasing';

interface Appointment { person_id: string; family: string; reason: string; effective_to: string }
export function PurchaseNomination({ school, person, name }: { school: string; person: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [family, setFamily] = useState('');
  const [reason, setReason] = useState('');
  const [end, setEnd] = useState('');
  const write = usePurchasingWrite<Appointment>(() => {
    setOpen(false);
    setFamily('');
    setEnd('');
    setReason('');
  });
  return <>
    <Button onClick={() => setOpen(true)}>Name purchasing approver</Button>
    {write.saved && !open && <Alert severity="success">Appointment recorded.</Alert>}
    <Dialog open={open} onClose={() => setOpen(false)} aria-labelledby={`appointment-${person}`}>
      <DialogTitle id={`appointment-${person}`}>Name {name} as an approver</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        {write.error && <Alert severity="error">{write.error}</Alert>}
        <NativeSelect value={family} inputProps={{ 'aria-label': 'Approval family' }} disabled={write.locked} onChange={e => setFamily(e.target.value)}>
          <option value="">Choose duty</option>
          <option value="FINANCE_PURCHASE_ORDER">Purchase orders and purchasing currency</option>
          <option value="FINANCE_SUPPLIER">Suppliers</option>
        </NativeSelect>
        <TextField label="End (UTC)" type="datetime-local" value={end} disabled={write.locked}
          slotProps={{ inputLabel: { shrink: true } }} onChange={e => setEnd(e.target.value)} />
        <TextField label="Reason for appointment" value={reason} disabled={write.locked}
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={e => setReason(e.target.value)} />
      </Stack></DialogContent>
      <DialogActions>
        <Button disabled={write.busy} onClick={() => setOpen(false)}>Close</Button>
        {write.retry ? <Button disabled={write.busy} onClick={write.retry}>Retry same appointment</Button> :
          <Button disabled={write.locked || !family || !end || !reason.trim() || !Number.isFinite(Date.parse(`${end}Z`))}
            onClick={() => void write.save(`/access/schools/${encodeURIComponent(school)}/approvers`, {
              family, person_id: person, reason, effective_to: new Date(`${end}Z`).toISOString(),
            })}>Confirm appointment</Button>}
      </DialogActions>
    </Dialog>
  </>;
}
