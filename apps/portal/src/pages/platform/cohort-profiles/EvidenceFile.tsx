import { useRef, useState } from 'react';
import { Alert, Box, Stack, TextField, Typography } from '@mui/material';
import { z } from 'zod';

const slug = z.string().regex(/^[a-z][a-z0-9_.-]{0,63}$/);
const ref = z.string().min(1).max(256);
const pass = z.literal('PASS');
const localeEvidence = z.strictObject({
  locale: z.string().regex(/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|\d{3}))?$/),
  surface: z.enum(['web', 'native']), script: z.string().regex(/^[A-Z][a-z]{3}$/), direction: z.enum(['ltr', 'rtl']),
  translation_key_version: ref.max(64), untranslated_critical_keys: z.array(z.string()).max(0),
  review_kind: z.enum(['professional', 'context_competent']), review_ref: ref, a11y_ref: ref,
  wcag_level: z.literal('WCAG_2_2_AA').optional(),
  journeys: z.array(z.strictObject({
    journey: slug, evidence_ref: ref,
    checks: z.strictObject({
      rtl: pass, script_glyph: pass, long_name: pass, text_scale: pass, keyboard: pass,
      switch_access: pass, screen_reader: pass, target_48dp: pass.optional(),
    }),
  })).min(2).max(50),
}).refine(data => ['login', 'recovery'].every(name => data.journeys.some(j => j.journey === name)),
  'Include both login and recovery checks.').refine(data => data.surface === 'web'
    ? Boolean(data.wcag_level) : data.journeys.every(j => j.checks.target_48dp === 'PASS'),
  'Web needs WCAG 2.2 AA; native needs 48dp checks.');

const inventory = z.strictObject({
  inventory_type: z.enum(['OPERATIONS', 'CRASH', 'ANALYTICS', 'REPLAY']), journey: slug, signal_name: slug,
  unit: z.enum(['count', 'milliseconds', 'seconds', 'bytes', 'ratio']), outcome_values: z.array(slug).min(1).max(10),
  fields: z.array(z.strictObject({
    name: slug, transform: z.enum(['OPAQUE_ID', 'CATEGORY', 'NUMBER', 'BOOLEAN']),
    allowed_values: z.array(slug).min(1).max(50).optional(),
  }).refine(f => f.transform !== 'CATEGORY' || Boolean(f.allowed_values), 'Supply bounded category values.')).max(20),
  labels: z.array(z.strictObject({ name: slug, allowed_values: z.array(slug).min(1).max(20) })).max(8),
  retention_class: ref.max(64), retention_days: z.number().int().min(1).max(400), alert_owner: ref.max(128),
  runbook_ref: ref, missing_signal_after_seconds: z.number().int().min(60).max(604800),
});

export type Evidence = { locale?: string; body: Record<string, unknown> };

function parse(text: string, locale: boolean): Evidence {
  const raw: unknown = JSON.parse(text);
  if (!locale) return { body: inventory.parse(raw) };
  const { locale: code, ...body } = localeEvidence.parse(raw);
  return { locale: code, body };
}

/** Identical reviewed input on both desks. The server matches canonical content, not a file name or client digest. */
export function EvidenceFile({ locale, onChange }: { locale: boolean; onChange: (value: Evidence | null) => void }) {
  const pending = useRef<FileReader | null>(null);
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState('');
  function select(file?: File) {
    pending.current?.abort();
    onChange(null);
    setPreview('');
    setMessage('');
    if (!file) return;
    if (file.size > 256 * 1024) return setMessage('Choose a JSON file up to 256 KiB.');
    const reader = new FileReader();
    pending.current = reader;
    reader.onerror = () => setMessage('Could not read this file. Choose another file.');
    reader.onload = () => {
      if (pending.current !== reader) return;
      try {
        const evidence = parse(String(reader.result), locale);
        setPreview(JSON.stringify({ locale: evidence.locale, ...evidence.body }, null, 2));
        onChange(evidence);
      } catch (error) {
        const issue = error instanceof z.ZodError ? error.issues[0] : null;
        setMessage(issue ? `${issue.path.join('.') || 'Evidence'}: ${issue.message}` : 'Choose a valid JSON file.');
      }
    };
    reader.readAsText(file);
  }
  return <Stack spacing={2}>
    <Alert severity="info">Two operators must review the same file. The person who submitted it cannot approve it.
      Do not include personal data, credentials or intent IDs.</Alert>
    <Typography>{locale
      ? 'Choose the locale evidence JSON, including locale, translation review and login and recovery checks.'
      : 'Choose the inventory JSON with the signal, bounded fields and labels, retention schedule, alert owner and runbook.'}</Typography>
    <TextField type="file" label="Evidence file" slotProps={{ inputLabel: { shrink: true }, htmlInput: { accept: '.json,application/json' } }}
      onChange={event => select((event.target as HTMLInputElement).files?.[0])} />
    {message && <Alert severity="error">{message}</Alert>}
    {preview && <Box component="pre" tabIndex={0} aria-label="Review before confirming"
      sx={{ p: 2, bgcolor: 'action.hover', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{preview}</Box>}
  </Stack>;
}
