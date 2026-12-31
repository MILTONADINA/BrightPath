import { useState } from 'react';
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import { supplierPath, type Details, type Supplier, type SupplierInput, type Suppliers } from './purchase-wire';
import { useCursor, usePurchasingPage, usePurchasingWrite } from './use-purchasing';

const blank = { name: '', tax_id: '', payment_terms: '' };
export default function SuppliersPage() {
  const page = useCursor();
  const { data, error, refresh } = usePurchasingPage<Suppliers>(supplierPath, page.value);
  const [edit, setEdit] = useState<Supplier>();
  const [fields, setFields] = useState<Details>(blank);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  function select(row?: Supplier) {
    setEdit(row);
    setFields(row ? { name: row.name, tax_id: row.tax_id, payment_terms: row.payment_terms } : blank);
    setReason('');
  }
  const write = usePurchasingWrite<SupplierInput>(() => {
    select();
    setReasons({});
    refresh();
  });
  const { locked } = write;
  return <Stack spacing={2} sx={{ p: 2, maxWidth: 820 }}>
    <Typography component="h1" variant="h4">Suppliers</Typography>
    {write.saved && <Alert severity="success">Recorded. Only approved details can be used on a purchase.</Alert>}
    {(error || write.error) && <Alert severity="error">{error || write.error}</Alert>}
    {write.retry && <Button disabled={write.busy} onClick={write.retry}>Retry same submission</Button>}
    {!data && !error && <Typography role="status">Loading suppliers…</Typography>}
    {error && <Button onClick={refresh}>Reload</Button>}
    {data?.preparer && <Stack component="form" spacing={2} onSubmit={e => {
      e.preventDefault();
      void write.save(supplierPath, edit ? { action: 'CORRECT', supplier_id: edit.id, revision: edit.revision, ...fields, reason }
        : { action: 'CREATE', ...fields, reason });
    }}>
      <Typography>{edit ? `Correct ${edit.name}` : 'New supplier'}</Typography>
      <Typography>Another named approver must check these details. Changing payment terms blocks purchases until approval.</Typography>
      <TextField label="Supplier name" value={fields.name} disabled={locked} slotProps={{ htmlInput: { required: true, maxLength: 255 } }}
        onChange={e => setFields({ ...fields, name: e.target.value })} />
      <TextField label="Tax ID (optional)" value={fields.tax_id} disabled={locked} slotProps={{ htmlInput: { maxLength: 100 } }}
        onChange={e => setFields({ ...fields, tax_id: e.target.value })} />
      <TextField label="Payment terms" value={fields.payment_terms} disabled={locked} helperText="Terms only. Do not enter bank account numbers."
        slotProps={{ htmlInput: { maxLength: 100 } }} onChange={e => setFields({ ...fields, payment_terms: e.target.value })} />
      <TextField label="Reason and evidence" value={reason} disabled={locked} slotProps={{ htmlInput: { required: true, maxLength: 500 } }}
        onChange={e => setReason(e.target.value)} />
      <Button type="submit" variant="contained" disabled={locked || !fields.name.trim() || !reason.trim()}>{edit ? 'Submit correction' : 'Create supplier'}</Button>
      {edit && <Button disabled={locked} onClick={() => select()}>Discard correction</Button>}
    </Stack>}
    {data && !data.suppliers.length && <Typography>No suppliers on this page.</Typography>}
    {data?.suppliers.map(row => <Card key={row.id}><CardContent><Stack spacing={1}>
      <Typography component="h2" variant="h6">{row.name}</Typography>
      <Typography>{row.status} · Revision {row.revision}</Typography>
      {row.current_name && <Typography>Still in use: {row.current_name}</Typography>}
      <Typography>Tax ID: {row.tax_id || 'Not provided'} · Terms: {row.payment_terms || 'Not provided'}</Typography>
      <Typography>{row.reason}</Typography>
      {row.status !== 'Ended' && (data.preparer || row.canApprove) && <>
        {data.preparer && <Button disabled={locked || !!edit} onClick={() => select(row)}>Correct supplier</Button>}
        <TextField label={`Reason for ${row.name}`} value={reasons[row.id] ?? ''} disabled={locked}
          slotProps={{ htmlInput: { maxLength: 500 } }} onChange={e => setReasons({ ...reasons, [row.id]: e.target.value })} />
        <Button disabled={locked || !!edit || !reasons[row.id]?.trim()} onClick={() => void write.save(supplierPath, {
          action: row.canApprove ? 'APPROVE' : 'END', supplier_id: row.id, revision: row.revision, reason: reasons[row.id],
        })}>{row.canApprove ? 'Approve supplier' : 'End supplier'}</Button>
      </>}
    </Stack></CardContent></Card>)}
    {data && <Stack direction="row">
      <Button disabled={locked || !page.value || !!edit} onClick={page.previous}>Previous suppliers</Button>
      <Button disabled={locked || !data.next_cursor || !!edit} onClick={() => page.next(data.next_cursor)}>Next suppliers</Button>
    </Stack>}
  </Stack>;
}
