import { useState } from 'react';
import { Alert, Button, Card, CardContent, NativeSelect, Stack, TextField, Typography } from '@mui/material';
import { actionNames, purchasePath, type Board, type PurchaseInput, type PurchaseLine } from './purchase-wire';
import { useCursor, usePurchasingPage, usePurchasingWrite } from './use-purchasing';

const emptyLine = (): PurchaseLine => ({ description: '', quantity: 1, amount: '', supplier_id: '' });

export default function PurchasesPage() {
  const requests = useCursor();
  const suppliers = useCursor();
  const policies = useCursor();
  const { data: board, error, refresh } = usePurchasingPage<Board>(purchasePath, requests.value, suppliers.value, policies.value);
  const [currency, setCurrency] = useState('');
  const [proposal, setProposal] = useState('');
  const [source, setSource] = useState('');
  const [lines, setLines] = useState([emptyLine()]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const write = usePurchasingWrite<PurchaseInput>(input => {
    if ('lines' in input) {
      setLines([emptyLine()]);
      setChosen({});
      setCurrency('');
      requests.reset();
    } else if (input.action === 'PROPOSE') {
      setProposal('');
      setSource('');
    } else setReasons({});
    refresh();
  });
  const { locked } = write;
  const policyPath = `${purchasePath}/currencies`;
  function change(index: number, patch: Partial<PurchaseLine>) {
    setLines(rows => rows.map((line, i) => i === index ? { ...line, ...patch } : line));
  }
  return <Stack spacing={2} sx={{ p: 2, maxWidth: 820 }}>
    <Typography variant="h4" component="h1">Purchase requests</Typography>
    {write.saved && <Alert severity="success">Recorded. No payment has been made.</Alert>}
    {(error || write.error) && <Alert severity="error">{error || write.error}</Alert>}
    {write.retry && <Button disabled={write.busy} onClick={write.retry}>Retry same submission</Button>}
    {!board && !error && <Typography role="status">Loading requests…</Typography>}
    {!board && error && <Button onClick={refresh}>Reload</Button>}
    {board && <>
      {board.preparer && <Stack spacing={1}>
        <Typography variant="h6" component="h2">Purchasing currency policy</Typography>
        <Typography>Purchases only. A different named purchase approver must publish each proposal.</Typography>
        <NativeSelect value={proposal} disabled={locked} inputProps={{ 'aria-label': 'Purchasing currency' }} onChange={e => setProposal(e.target.value)}>
          <option value="">Choose a currency to propose</option>
          {board.currencyOptions?.map(code => <option key={code}>{code}</option>)}
        </NativeSelect>
        <TextField label="Policy source" value={source} disabled={locked} onChange={e => setSource(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
        <Button disabled={locked || !proposal || !source.trim()} onClick={() => void write.save(policyPath, {
          action: 'PROPOSE', currency: proposal, reason: source,
        })}>Propose currency</Button>
      </Stack>}
      {board.proposals?.map(p => <Card key={p.id}><CardContent><Stack spacing={1}>
        <Typography>Pending currency: {p.currency} · {p.reason}</Typography>
        {p.canPublish && <>
          <TextField label="Publication evidence" value={reasons[p.id] ?? ''} disabled={locked}
            onChange={e => setReasons({ ...reasons, [p.id]: e.target.value })} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Button disabled={locked || !reasons[p.id]?.trim()} onClick={() => void write.save(policyPath, {
            action: 'PUBLISH', proposal_id: p.id, reason: reasons[p.id],
          })}>Publish currency</Button>
        </>}
      </Stack></CardContent></Card>)}
      {(policies.value || board.policyCursor) && <Stack direction="row">
        <Button disabled={locked || !policies.value} onClick={policies.previous}>Previous policies</Button>
        <Button disabled={locked || !board.policyCursor} onClick={() => policies.next(board.policyCursor)}>Next policies</Button>
      </Stack>}
      {board.preparer && <Stack component="form" spacing={2} onSubmit={e => {
        e.preventDefault();
        void write.save(purchasePath, { lines, currency });
      }}>
        <Typography variant="h6" component="h2">New request</Typography>
        {!board.currencies.length && <Alert severity="warning">Not available until your school publishes its currency policy.</Alert>}
        {!board.suppliers.length && <Alert severity="info">No approved suppliers on this page. Use Finance → Suppliers to propose one.</Alert>}
        <NativeSelect value={currency} disabled={locked} inputProps={{ 'aria-label': 'Currency', required: true }} onChange={e => setCurrency(e.target.value)}>
          <option value="">Choose currency</option>
          {board.currencies.map(code => <option key={code}>{code}</option>)}
        </NativeSelect>
        <NativeSelect value={lines[0].supplier_id} disabled={locked} inputProps={{ 'aria-label': 'Supplier', required: true }}
          onChange={e => {
            const id = e.target.value;
            setChosen({ ...chosen, [id]: e.target.selectedOptions[0].text });
            setLines(rows => rows.map(line => ({ ...line, supplier_id: id })));
          }}>
          <option value="">Choose supplier</option>
          {lines[0].supplier_id && !board.suppliers.some(s => s.id === lines[0].supplier_id) &&
            <option value={lines[0].supplier_id}>{chosen[lines[0].supplier_id]}</option>}
          {board.suppliers.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}
        </NativeSelect>
        <Stack direction="row">
          <Button disabled={locked || !suppliers.value} onClick={suppliers.previous}>Previous suppliers</Button>
          <Button disabled={locked || !board.supplierCursor} onClick={() => suppliers.next(board.supplierCursor)}>Next suppliers</Button>
        </Stack>
        {lines.map((line, i) => <Stack key={i} spacing={1}>
          <TextField disabled={locked} label="Description" value={line.description} onChange={e => change(i, { description: e.target.value })}
            slotProps={{ htmlInput: { required: true, maxLength: 160 } }} />
          <TextField disabled={locked} label="Quantity" type="number" value={line.quantity || ''}
            onChange={e => change(i, { quantity: Number(e.target.value) })}
            slotProps={{ htmlInput: { min: 1, max: 9999, required: true } }} />
          <TextField disabled={locked} label="Unit price" value={line.amount} onChange={e => change(i, { amount: e.target.value })}
            slotProps={{ htmlInput: { inputMode: 'decimal', required: true, pattern: '(0|[1-9][0-9]{0,9})([.][0-9]{1,4})?' } }} />
          {lines.length > 1 && <Button disabled={locked} onClick={() => setLines(lines.filter((_, j) => i !== j))}>Remove line</Button>}
        </Stack>)}
        <Button disabled={locked || lines.length >= 50} onClick={() => setLines([...lines, { ...emptyLine(), supplier_id: lines[0].supplier_id }])}>Add line</Button>
        <Button variant="contained" type="submit" disabled={locked || !board.currencies.length}>Submit request</Button>
      </Stack>}
      {!board.requests.length && <Typography>No requests on this page.</Typography>}
      {board.requests.map(row => <Card key={row.request_id}><CardContent><Stack spacing={1}>
        <Typography variant="h6" component="h2">{row.number && `Order ${row.number} · `}{row.status} · {row.currency} {row.total}</Typography>
        {row.reason && <Typography>{row.reason}</Typography>}
        {row.lines.map((line, i) => <Typography key={i}>
          {line.description} — {line.supplier_name}: {line.quantity} × {line.amount}
        </Typography>)}
        {row.actions.length > 0 && <>
          <TextField label="Reason and evidence" disabled={locked} value={reasons[row.request_id] ?? ''} slotProps={{ htmlInput: { maxLength: 500 } }}
            onChange={e => setReasons({ ...reasons, [row.request_id]: e.target.value })} />
          {row.actions.map(action => <Button key={action} disabled={locked || !reasons[row.request_id]?.trim()} onClick={() => void write.save(`${purchasePath}/decisions`, {
            request_id: row.request_id, reviewed_lines: row.reviewed_lines,
            ...(row.order_id && { order_id: row.order_id }), action, reason: reasons[row.request_id],
          })}>{actionNames[action]}</Button>)}
        </>}
      </Stack></CardContent></Card>)}
      <Stack direction="row">
        <Button disabled={locked || !requests.value} onClick={requests.previous}>Previous requests</Button>
        <Button disabled={locked || !board.next_cursor} onClick={() => requests.next(board.next_cursor)}>Next requests</Button>
      </Stack>
    </>}
  </Stack>;
}
