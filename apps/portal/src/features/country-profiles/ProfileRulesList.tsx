/**
 * ProfileRulesList: the selected profile's phone, address and name rules in
 * plain language (feature 11 Screen Requirements "Validation rules page").
 * Read-only: tenants cannot type or edit a pattern here, and no regular
 * expression is ever displayed or accepted.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { COPY } from './copy';
import type { CountryProfileVersion } from './types';

function phoneSentence(profile: CountryProfileVersion): string {
  const r = profile.phone_rules;
  if (!r) return COPY.rulesNotStated;
  const parts: string[] = [];
  if (r.description) parts.push(r.description);
  if (r.accepts_international) parts.push('Numbers with a country code are accepted.');
  if (r.accepts_local) parts.push('Local numbers are accepted.');
  if (r.example) parts.push(`Example: ${r.example}.`);
  return parts.length ? parts.join(' ') : COPY.rulesNotStated;
}

function addressSentence(profile: CountryProfileVersion): string {
  const r = profile.address_rules;
  if (!r) return COPY.rulesNotStated;
  const parts: string[] = [];
  if (r.description) parts.push(r.description);
  if (r.max_lines) parts.push(`Up to ${r.max_lines} free-text lines.`);
  const optional = (r.structured_parts ?? []).map((p) => p.label);
  if (optional.length) parts.push(`Optional parts: ${optional.join(', ')}.`);
  return parts.length ? parts.join(' ') : COPY.rulesNotStated;
}

function nameSentence(profile: CountryProfileVersion): string {
  const r = profile.name_rules;
  const parts: string[] = ['One full name field. A single name is fine. Names are kept exactly as written.'];
  if (r?.description) parts.push(r.description);
  if (r?.max_length) parts.push(`Up to ${r.max_length} characters.`);
  if (r?.scripts?.length) parts.push(`Scripts: ${r.scripts.join(', ')}.`);
  return parts.join(' ');
}

export function ProfileRulesList({ profile }: { profile: CountryProfileVersion }) {
  const rows: Array<[string, string]> = [
    [COPY.phoneRulesHeading, phoneSentence(profile)],
    [COPY.addressRulesHeading, addressSentence(profile)],
    [COPY.nameRulesHeading, nameSentence(profile)],
  ];
  return (
    <Box component="dl" sx={{ m: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {rows.map(([heading, text]) => (
        <Box key={heading} sx={{ borderBottom: 1, borderColor: 'divider', pb: 1.5 }}>
          <Typography component="dt" variant="subtitle2">{heading}</Typography>
          <Typography component="dd" variant="body2" sx={{ m: 0, color: 'text.secondary' }}>{text}</Typography>
        </Box>
      ))}
    </Box>
  );
}
