import Box from '@mui/material/Box';
import { formatInstantWithZone, isoWithOffset } from '@/lib/api/saas-lifecycle';

interface ZonedTimeProps {
  iso: string | null | undefined;
  timeZone: string | null | undefined;
  fallback?: string;
}

/** An instant shown in the school timezone with its IANA name and UTC offset. */
export function ZonedTime({ iso, timeZone, fallback = 'Not set' }: ZonedTimeProps) {
  const text = formatInstantWithZone(iso, timeZone);
  if (!iso || !text) return <Box component="span">{fallback}</Box>;
  return (
    <Box component="time" dateTime={isoWithOffset(iso, timeZone)}>
      {text}
    </Box>
  );
}
