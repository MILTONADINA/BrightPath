import { Typography } from '@mui/material';
import { REGIONS, type PriceVersion } from './price-list-api';

/** The stored values as they are; amounts are minor-unit text. */
export function VersionValues({ version }: { version: PriceVersion }) {
  const { kind, payload } = version;
  if (kind === 'trial_terms') {
    return <Typography variant="body2">{String(payload.length_days)} trial days, {String(payload.sms_allowance)} SMS.</Typography>;
  }
  if (kind === 'region_map') {
    return <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
      {Object.entries(payload).map(([code, region]) => `${code}=${String(region)}`).join(', ')}
    </Typography>;
  }
  return <>{REGIONS.map((region) => {
    const row = payload[region] as Record<string, string> | undefined;
    return row && <Typography key={region} variant="body2">
      {region}: {row.currency} {row.unit_minor} per student each {row.period}, minimum {row.minimum_minor} (minor units).
    </Typography>;
  })}</>;
}
