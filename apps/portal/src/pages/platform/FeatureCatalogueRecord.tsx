import { useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import type { CatalogueDraft, CatalogueVersion } from '@/lib/api/feature-catalogue';

export function FeatureCatalogueRecord({ row, operator, busy, submit }: {
  row: CatalogueVersion; operator: string; busy: boolean;
  submit: (change: CatalogueDraft | string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('');
  const own = row.drafted_by.toLowerCase() === operator.toLowerCase();
  const retirement = row.action === 'RETIRE';
  const label = `${row.key} version ${row.version}`;

  async function retire() {
    if (await submit({ action: 'RETIRE', key: row.key, reason: reason.trim() })) setReason('');
  }

  return (
    <Card variant="outlined" component="article" sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Stack spacing={1} alignItems="flex-start">
          <Chip label={`${row.published_by ? 'Published' : 'Draft'} ${retirement ? 'retirement' : 'feature'} · version ${row.version}`} />
          <Typography component="h3" variant="h6">{row.name}</Typography>
          <Typography>{row.base_price == null ? 'No price yet' : `${row.currency} ${row.base_price}`}</Typography>
          <Typography>Kind: {row.kind}{row.description ? ` · ${row.description}` : ''}</Typography>
          <Typography>Reason: {row.reason}</Typography>
          <Typography variant="body2">Drafted by {own ? 'you' : row.drafted_by}</Typography>
          {!row.latest && <Typography>Superseded</Typography>}
          {row.latest && !row.published_by && (row.base_price == null && !retirement ? (
            <Stack spacing={1}>
              <Alert severity="info">Add a price and currency in a new draft before publication.</Alert>
              <TextField label="Base price" value={price} onChange={e => setPrice(e.target.value)} />
              <TextField label="Currency" value={currency} onChange={e => setCurrency(e.target.value)} />
              <Button disabled={busy || !price.trim() || !currency.trim()} onClick={() => void submit({
                key: row.key, action: 'OFFER', name: row.name, description: row.description ?? undefined,
                kind: row.kind, reason: row.reason, base_price: price.trim(), currency: currency.trim().toUpperCase(),
              })}>Draft with price</Button>
            </Stack>
          ) : own ? (
            <Alert severity="info">A different operator must publish your draft.</Alert>
          ) : (
            <Button variant="outlined" disabled={busy} aria-label={`Publish ${label}`}
              onClick={() => void submit(row.id)}>Publish</Button>
          ))}
          {row.latest && row.published_by && !retirement && (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <TextField size="small" label="Reason to retire" value={reason} disabled={busy}
                onChange={event => setReason(event.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
              <Button color="warning" disabled={busy || !reason.trim()} aria-label={`Retire ${label}`}
                onClick={() => void retire()}>Draft retirement</Button>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
