import { useState, type FormEvent } from 'react';
import { Button, Card, CardContent, MenuItem, Stack, TextField, Typography } from '@mui/material';
import type { PriceDraft, PriceKind } from '@/lib/api/price-catalogue';
import { LinesField } from './LinesField';
import { emptyLine, lineReady, toLine, type RuleKey } from './price-lines';

const RULES: Record<RuleKey, string> = {
  institution_multiplier: 'Institution level factor',
  multi_school: 'Several schools discount',
  annual_prepay: 'Annual prepayment discount',
};
const blank = () => ({
  addonKey: `addon_${crypto.randomUUID().split('-').join('')}`,
  rule: 'institution_multiplier' as RuleKey,
  name: '',
  description: '',
  unit: '',
  price: '',
  currency: '',
  reason: '',
  lines: [emptyLine()],
});

export function PriceDraftForm({
  kind,
  busy,
  submit,
}: {
  kind: PriceKind;
  busy: boolean;
  submit: (draft: PriceDraft) => Promise<boolean>;
}) {
  const [form, setForm] = useState(blank);
  const set =
    (field: 'name' | 'description' | 'unit' | 'price' | 'currency' | 'reason') =>
    (event: { target: { value: string } }) =>
      setForm((now) => ({ ...now, [field]: event.target.value }));
  const record = kind === 'PARAMETER' ? 'parameter' : form.rule;
  const addon = kind === 'ADDON';
  const priced = kind !== 'PRICING_RULE';
  const ready =
    !busy &&
    !!form.name.trim() &&
    !!form.reason.trim() &&
    (!priced || form.currency.trim().length === 3) &&
    (!addon || !!form.price.trim()) &&
    (kind !== 'PARAMETER' || !!form.unit.trim()) &&
    (addon || form.lines.every((line) => lineReady(record, line)));

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const saved = await submit({
      kind,
      action: 'OFFER',
      reason: form.reason.trim(),
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      // The plan builder prices one parameter: the number of seats.
      key: addon ? form.addonKey : kind === 'PARAMETER' ? 'max_seats' : form.rule,
      ...(priced ? { currency: form.currency.trim().toUpperCase() } : {}),
      ...(addon
        ? { price: form.price.trim() }
        : { lines: form.lines.map((line) => toLine(record, line)) }),
      ...(kind === 'PARAMETER' ? { unit: form.unit.trim() } : {}),
    });
    if (saved) setForm(blank());
  }

  const field = (label: string, name: Parameters<typeof set>[0], max: number) => (
    <TextField
      label={label}
      value={form[name]}
      disabled={busy}
      onChange={set(name)}
      slotProps={{ htmlInput: { maxLength: max } }}
    />
  );

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={(event) => void send(event)}>
          <Typography variant="h6" component="h2">
            New draft
          </Typography>
          {kind === 'PRICING_RULE' && (
            <TextField
              select
              label="Rule"
              value={form.rule}
              disabled={busy}
              onChange={(e) =>
                setForm({ ...form, rule: e.target.value as RuleKey, lines: [emptyLine()] })
              }
            >
              {Object.entries(RULES).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          )}
          {field('Name', 'name', 100)}
          {addon && field('Price', 'price', 16)}
          {kind === 'PARAMETER' && field('Unit', 'unit', 32)}
          {priced && field('Currency (three letters)', 'currency', 3)}
          {!addon && (
            <LinesField
              record={record}
              lines={form.lines}
              busy={busy}
              onChange={(lines) => setForm({ ...form, lines })}
            />
          )}
          {field('Description (optional)', 'description', 500)}
          {field('Reason', 'reason', 500)}
          <Button type="submit" variant="contained" disabled={!ready}>
            Save draft
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
