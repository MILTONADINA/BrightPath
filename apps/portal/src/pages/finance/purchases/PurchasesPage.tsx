import { useEffect, useState } from 'react';
import { Alert, Button, Card, CardContent, NativeSelect, Stack, TextField, Typography } from '@mui/material';
import { classifyCollectionFailure } from '../collection/collection-online-only';
import { readBoard, sendPurchase, type Board, type PurchaseInput, type PurchaseLine } from './purchase-wire';

const emptyLine = (): PurchaseLine => ({ description: '', quantity: 1, amount: '', supplier_id: '' });

export default function PurchasesPage() {
  const [board, setBoard] = useState<Board>();
  const [page, setPage] = useState(0);
  const [supplierPage, setSupplierPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState<{ input: PurchaseInput; intent: string }>();
  const [currency, setCurrency] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});
  useEffect(() => {
    let current = true;
    setBoard(undefined);
    setError('');
    readBoard(page, supplierPage).then(data => {
      if (current) setBoard(data);
    }, cause => {
      if (current) setError(classifyCollectionFailure(cause, { mutation: false }).message);
    });
    return () => { current = false; };
  }, [page, supplierPage, refresh]);

  async function save(input: PurchaseInput, intent = crypto.randomUUID().toString()) {
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await sendPurchase(input, intent);
      setSaved(true);
      setRetry(undefined);
      if ('lines' in input) {
        setLines([emptyLine()]);
        setChosen({});
        setCurrency('');
        setPage(0);
      } else setReasons({});
      setRefresh(n => n + 1);
    } catch (cause) {
      const failure = classifyCollectionFailure(cause, { mutation: true });
      setRetry(failure.kind === 'indeterminate' ? { input, intent } : undefined);
      setError(failure.code === 'APPROVER_NOT_NAMED_YET'
        ? 'Invite another person and name them as purchase approver.' : failure.message);
    } finally { setBusy(false); }
  }

  function change(index: number, patch: Partial<PurchaseLine>) {
    setLines(rows => rows.map((line, i) => i === index ? { ...line, ...patch } : line));
  }
  const locked = busy || !!retry;
  return <Stack spacing={2} sx={{ p: 2, maxWidth: 820 }}>
    <Typography variant="h4" component="h1">Purchase requests</Typography>
    {saved && <Alert severity="success">Recorded. No payment has been made.</Alert>}
    {error && <Alert severity="error">{error}</Alert>}
    {retry && <Button disabled={busy} onClick={() => void save(retry.input, retry.intent)}>Retry same submission</Button>}
    {!board && !error && <Typography role="status">Loading requests…</Typography>}
    {!board && error && <Button onClick={() => setRefresh(n => n + 1)}>Reload</Button>}
    {board && <>
      {board.preparer && <Stack component="form" spacing={2} onSubmit={e => {
        e.preventDefault();
        void save({ lines, currency });
      }}>
        {!board.currencies.length && <Alert severity="warning">Not available until your school publishes its currency policy.</Alert>}
        {!board.suppliers.length && <Alert severity="info">No active suppliers on this page.</Alert>}
        <NativeSelect value={currency} inputProps={{ 'aria-label': 'Currency', required: true }}
          onChange={e => setCurrency(e.target.value)}>
          <option value="">Choose currency</option>
          {board.currencies.map(code => <option key={code}>{code}</option>)}
        </NativeSelect>
        {lines.map((line, i) => <Stack key={i} spacing={1}>
          <NativeSelect value={line.supplier_id} inputProps={{ 'aria-label': 'Supplier', required: true }}
            onChange={e => {
              const id = e.target.value;
              setChosen({ ...chosen, [id]: e.target.selectedOptions[0].text });
              change(i, { supplier_id: id });
            }}>
            <option value="">Choose supplier</option>
            {line.supplier_id && !board.suppliers.some(s => s.id === line.supplier_id) &&
              <option value={line.supplier_id}>{chosen[line.supplier_id]}</option>}
            {board.suppliers.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}
          </NativeSelect>
          <TextField label="Description" value={line.description} onChange={e => change(i, { description: e.target.value })}
            slotProps={{ htmlInput: { required: true, maxLength: 160 } }} />
          <TextField label="Quantity" type="number" value={line.quantity || ''}
            onChange={e => change(i, { quantity: Number(e.target.value) })}
            slotProps={{ htmlInput: { min: 1, max: 9999, required: true } }} />
          <TextField label="Unit price" value={line.amount} onChange={e => change(i, { amount: e.target.value })}
            slotProps={{ htmlInput: { inputMode: 'decimal', required: true, pattern: '(0|[1-9][0-9]{0,9})([.][0-9]{1,2})?' } }} />
          {lines.length > 1 && <Button onClick={() => setLines(lines.filter((_, j) => i !== j))}>Remove line</Button>}
        </Stack>)}
        <Stack direction="row">
          <Button disabled={locked || !supplierPage} onClick={() => setSupplierPage(n => n - 1)}>Previous suppliers</Button>
          <Button disabled={locked || !board.moreSuppliers} onClick={() => setSupplierPage(n => n + 1)}>Next suppliers</Button>
        </Stack>
        <Button disabled={locked || lines.length >= 50} onClick={() => setLines([...lines, emptyLine()])}>Add line</Button>
        <Button variant="contained" type="submit" disabled={locked || !board.currencies.length}>Submit request</Button>
      </Stack>}
      {!board.requests.length && <Typography>No requests on this page.</Typography>}
      {board.requests.map(row => <Card key={row.request_id}><CardContent><Stack spacing={1}>
        <Typography variant="h6">{row.status} · {row.currency} {row.total}</Typography>
        {row.lines.map((line, i) => <Typography key={i}>
          {line.description} — {line.supplier_name}: {line.quantity} × {line.amount}
        </Typography>)}
        {(row.canApprove || row.canReceive) && <>
          <TextField label="Reason and evidence" value={reasons[row.request_id] ?? ''} slotProps={{ htmlInput: { maxLength: 500 } }}
            onChange={e => setReasons({ ...reasons, [row.request_id]: e.target.value })} />
          <Button disabled={locked || !reasons[row.request_id]?.trim()} onClick={() => void save({
            request_id: row.request_id, action: row.canApprove ? 'APPROVE' : 'RECEIVE', reason: reasons[row.request_id],
          })}>{row.canApprove ? 'Approve request' : 'Confirm full delivery'}</Button>
        </>}
      </Stack></CardContent></Card>)}
      <Stack direction="row">
        <Button disabled={locked || !page} onClick={() => setPage(n => n - 1)}>Previous requests</Button>
        <Button disabled={locked || !board.moreRequests} onClick={() => setPage(n => n + 1)}>Next requests</Button>
      </Stack>
    </>}
  </Stack>;
}
