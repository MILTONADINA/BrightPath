import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AuditSearchPanel } from '@/components/tenant-isolation/AuditSearchPanel';

/**
 * Feature 37 US-37.1 (BP-AUDIT-SEARCH-001): school administrator audit
 * search. GET /audit/search returns only the caller's own tenant and school
 * facts, metadata only; the snapshot export calls POST /audit/search/snapshots.
 */
export default function AuditSearch() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Audit search
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Who did what, to which record, and when - for your school only. Record contents are never shown.
        </Typography>
      </Box>
      <AuditSearchPanel scope="school" />
    </Box>
  );
}
