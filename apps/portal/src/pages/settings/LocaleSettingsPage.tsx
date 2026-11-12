/**
 * Locale Settings Page (feature 11, US-11.2).
 *
 * Settings > Country and locale: the selected country profile card, school
 * time zone / currency / calendar policy, a read-only check of names and
 * contacts against the profile, purpose-bound label sets, and the user's own
 * display preferences. Every call goes through the NestJS backend; the page is
 * online-only (no service worker, nothing cached or queued). The route is
 * code-split in routes/shared.routes.imports.ts.
 */
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import { PageHeader } from '@/components/shared/PageHeader';
import { ContactTryOutPanel } from '@/features/country-profiles/ContactTryOutPanel';
import { CountryProfileCard } from '@/features/country-profiles/CountryProfileCard';
import { useTenantCountryProfile } from '@/features/country-profiles/hooks';
import { LabelSetEditor } from '@/features/country-profiles/LabelSetEditor';
import { LocaleFormatsPanel } from '@/features/country-profiles/LocaleFormatsPanel';
import { isSelectableStatus } from '@/features/country-profiles/status';
import { UserDisplayPreferences } from '@/features/country-profiles/UserDisplayPreferences';

export default function LocaleSettingsPage() {
  const selection = useTenantCountryProfile();
  const profile = selection.data?.profile ?? null;
  // Profile-dependent tools appear only for a usable (EVIDENCED) profile; a
  // PROPOSAL, RETIRED or unrecognised profile exposes none of them.
  const usable = profile !== null && isSelectableStatus(profile.status);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Country and locale" description="Country profile, time zone, currency and labels" />
      <CountryProfileCard />
      {selection.isSuccess && (
        <Card variant="outlined">
          <CardContent>
            <LocaleFormatsPanel
              key={`${selection.data?.timezone ?? ''}|${selection.data?.currency ?? ''}`}
              selection={selection.data ?? null}
            />
          </CardContent>
        </Card>
      )}
      {usable && profile && (
        <>
          <Card variant="outlined">
            <CardContent>
              <ContactTryOutPanel profile={profile} />
            </CardContent>
          </Card>
          <Card variant="outlined">
            <CardContent>
              <LabelSetEditor labelSets={profile.label_sets} />
            </CardContent>
          </Card>
        </>
      )}
      <Card variant="outlined">
        <CardContent>
          <UserDisplayPreferences />
        </CardContent>
      </Card>
    </Box>
  );
}
