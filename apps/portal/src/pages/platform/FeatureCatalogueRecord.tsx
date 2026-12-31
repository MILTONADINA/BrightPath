import { useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material';
import type { CatalogueDraft, CatalogueVersion } from '@/lib/api/feature-catalogue';

export function FeatureCatalogueRecord({ row, operator, busy, submit }: {
  row: CatalogueVersion; operator: string; busy: boolean;
  submit: (change: CatalogueDraft | string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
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
          <Typography component="h3" variant="h6">{row.name} ({row.key})</Typography>
          <Typography>Kind: {row.kind}{row.description ? ` · ${row.description}` : ''}</Typography>
          <Typography>Reason: {row.reason}</Typography>
          <Typography variant="body2">Drafted by {own ? 'you' : row.drafted_by}</Typography>
          {!row.published_by && (own ? (
            <Alert severity="info">A different operator must publish your draft.</Alert>
          ) : (
            <Button variant="outlined" disabled={busy} aria-label={`Publish ${label}`}
              onClick={() => void submit(row.id)}>Publish</Button>
          ))}
          {row.published_by && !retirement && (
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
