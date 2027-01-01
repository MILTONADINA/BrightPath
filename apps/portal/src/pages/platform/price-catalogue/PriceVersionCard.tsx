import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import type { PriceDraft, PriceLine, PriceVersion } from '@/lib/api/price-catalogue';

const describe = (line: PriceLine, currency: string | null) =>
  [
    line.label,
    line.min_units === undefined ? undefined : `${line.min_units} to ${line.max_units}`,
    line.amount === undefined ? `rate ${line.rate}` : `${currency} ${line.amount}`,
  ]
    .filter(Boolean)
    .join(': ');

export function PriceVersionCard({
  row,
  operator,
  busy,
  submit,
}: {
  row: PriceVersion;
  operator: string;
  busy: boolean;
  submit: (change: PriceDraft | string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');
  const own = row.drafted_by.toLowerCase() === operator.toLowerCase();
  const retirement = row.action === 'RETIRE';
  const label = `${row.name} version ${row.version}`;

  async function retire() {
    if (await submit({ kind: row.kind, action: 'RETIRE', key: row.key, reason: reason.trim() }))
      setReason('');
  }

  return (
    <Card variant="outlined" component="article" sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Stack spacing={1} alignItems="flex-start">
          <Chip
            label={`${row.published_by ? 'Published' : 'Draft'}${retirement ? ' retirement' : ''} · version ${row.version}`}
          />
          <Typography component="h3" variant="h6">
            {row.name}
          </Typography>
          {row.price !== null && (
            <Typography>
              {row.currency} {row.price}
            </Typography>
          )}
          {row.unit && <Typography>Per {row.unit}</Typography>}
          {row.lines.map((line, at) => (
            <Typography key={at}>{describe(line, row.currency)}</Typography>
          ))}
          <Typography>Reason: {row.reason}</Typography>
          <Typography variant="body2">Drafted by {own ? 'you' : 'another operator'}</Typography>
          {!row.latest && <Typography>Superseded</Typography>}
          {row.latest &&
            !row.published_by &&
            (own ? (
              <Alert severity="info">A different operator must publish your draft.</Alert>
            ) : (
              <Button
                variant="outlined"
                disabled={busy}
                aria-label={`Publish ${label}`}
                onClick={() => void submit(row.id)}
              >
                Publish
              </Button>
            ))}
          {row.latest && row.published_by && !retirement && (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <TextField
                size="small"
                label="Reason to retire"
                value={reason}
                disabled={busy}
                onChange={(e) => setReason(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />
              <Button
                color="warning"
                disabled={busy || !reason.trim()}
                aria-label={`Retire ${label}`}
                onClick={() => void retire()}
              >
                Draft retirement
              </Button>
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
