/** What one request asks for, in words. Record ids are never printed. */
import Typography from '@mui/material/Typography';
import type { GovernedRequest } from '@/lib/api/tvet/rule-publication';

const FIELDS: [key: string, label: string][] = [
  ['ruleKey', 'Rule name'],
  ['accreditorRef', 'Accreditor reference'],
  ['mappingEvidenceRef', 'Mapping evidence reference'],
  ['definition', 'Rule definition'],
  ['effectiveFrom', 'Effective from'],
  ['effectiveUntil', 'Effective until'],
  ['reason', 'Reason'],
  ['evidenceRef', 'Evidence reference'],
];

function text(key: string, value: unknown): string {
  if (typeof value === 'object') return JSON.stringify(value);
  return key.startsWith('effective') ? new Date(String(value)).toLocaleString() : String(value);
}

export function RequestDetails({ request }: { request: GovernedRequest }) {
  const rows = [
    ...(request.subject
      ? [
          ['Programme', request.subject.programme],
          ['Certification rule version', request.subject.certification_version],
        ]
      : []),
    ...FIELDS.filter(([key]) => request.payload[key] != null).map(([key, label]) => [
      label,
      text(key, request.payload[key]),
    ]),
  ];
  return (
    <>
      {rows.map(([label, value]) => (
        <Typography key={label} variant="body2" sx={{ wordBreak: 'break-word' }}>
          {`${label}: ${value}`}
        </Typography>
      ))}
      {request.subject && (
        <Typography variant="body2">The certification rule is recorded by the school.</Typography>
      )}
    </>
  );
}
