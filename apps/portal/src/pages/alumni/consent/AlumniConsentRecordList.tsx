/**
 * BPB-ALUMNI-PROFILE-CONSENT US-50.2 (feature 50): read-only consent record
 * per alumnus, opened from the staff directory tab.
 *
 * Feature 45 (FR-001..FR-004) forbids rendering unpublished legacy fields in
 * the directory, so this list shows identity only (name and class year) plus
 * the "Consent and visibility" action; the grant-bound directory search above
 * it remains the only place profile fields are shown.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlumniConsentRecordDialog } from './AlumniConsentRecordDialog';

export interface ConsentListAlumnus {
  id: string;
  name: string;
  graduation_year?: number | null;
}

export function AlumniConsentRecordList({ alumni }: { alumni: ConsentListAlumnus[] }) {
  const [consentFor, setConsentFor] = useState<ConsentListAlumnus | null>(null);
  if (alumni.length === 0) {
    // Feature 50 Screen Requirements: the empty state is "No alumni yet" —
    // distinct from the grant-bound search result above it, which is the only
    // read this tab performs.
    return (
      <Card>
        <CardContent sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }} data-testid="alumni-consent-empty">
          <Box component="p" sx={{ fontWeight: 500, mb: 0.5 }}>No alumni yet</Box>
          <Box component="p" sx={{ fontSize: '0.875rem' }}>
            Consent records appear here for every alumnus on file.
          </Box>
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader><CardTitle sx={{ fontSize: '1.125rem' }}>Consent records</CardTitle></CardHeader>
      <CardContent>
        <AlumniConsentRecordDialog alumniId={consentFor?.id ?? null} alumniName={consentFor?.name} onClose={() => setConsentFor(null)} />
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          {alumni.map((alumnus) => (
            <Box component="li" key={alumnus.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
              <span>
                {alumnus.name}
                {alumnus.graduation_year ? ` (Class of ${alumnus.graduation_year})` : ''}
              </span>
              <Button variant="outlined" size="small" onClick={() => setConsentFor(alumnus)} sx={{ minHeight: 48 }} aria-label={`Consent and visibility for ${alumnus.name}`}>
                Consent and visibility
              </Button>
            </Box>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
