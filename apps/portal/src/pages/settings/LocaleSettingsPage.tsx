/**
 * Locale Settings Page (feature 08 FR-003, US-08.3, Screen Requirements:
 * country / preset / locale settings). Every language the tenant lists or the
 * release profile names reads "Evidenced" (its login and recovery journeys
 * passed locale admission) or "Not yet available" (no cell, or a refused one).
 * Only evidenced languages can be chosen; a language that is not yet
 * available never appears as a choice, so no control executes a non-enabled
 * operation (INV-TRUTH-003). The draft profile is English-only. Online-only.
 *
 * Feature 11 (US-11.2): the selected country profile card, school time zone /
 * currency / calendar policy, a read-only check of names and contacts against
 * the profile, purpose-bound label sets and the user's own display
 * preferences are rendered alongside the language evidence.
 *
 * OPEN QUESTION: the claims projection has no fixed dimension key for
 * languages; "locale" and "language" are read (useProfileEvidenceCells). With
 * neither present every language is not yet available (deny by default).
 */
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { useLocale } from "@/hooks/useLocale";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { classifyCohortError } from "@/hooks/cohort-profiles/cohort-profiles-api";
import {
  useProfileEvidenceCells,
  type ProfileEvidenceCells,
} from "@/hooks/cohort-profiles/useProfileEvidenceCells";
import {
  OnlineOnlyNotice,
  ProfileEvidenceGate,
} from "@/components/cohort-profiles/ProfileEvidenceGate";
import { profileLine } from "@/components/cohort-profiles/ProfileEvidenceGate.helpers";
import {
  EvidenceCellTable,
  type EvidenceRow,
} from "@/components/cohort-profiles/EvidenceCellTable";
import { LocaleFormatPreferences } from "@/components/cohort-profiles/LocaleFormatPreferences";
import { CohortError, CohortLoading } from "@/pages/platform/cohort-profiles/CohortProfileStates";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import { ContactTryOutPanel } from "@/features/country-profiles/ContactTryOutPanel";
import { CountryProfileCard } from "@/features/country-profiles/CountryProfileCard";
import { useTenantCountryProfile } from "@/features/country-profiles/hooks";
import { LabelSetEditor } from "@/features/country-profiles/LabelSetEditor";
import { LocaleFormatsPanel } from "@/features/country-profiles/LocaleFormatsPanel";
import { isSelectableStatus } from "@/features/country-profiles/status";
import { UserDisplayPreferences } from "@/features/country-profiles/UserDisplayPreferences";

interface LanguageOption {
  locale_code: string;
  locale_name: string;
}

/** Profile language cells first, then tenant-listed languages without a cell. */
function languageRows(
  evidence: Pick<ProfileEvidenceCells, "cellsOf" | "statusOf">,
  tenantLocales: readonly LanguageOption[],
): EvidenceRow[] {
  const rows = new Map<string, EvidenceRow>();
  for (const cell of evidence.cellsOf("locale")) {
    rows.set(cell.subject.toLowerCase(), {
      key: `locale:${cell.subject}`,
      name: cell.label,
      code: cell.subject,
      status: evidence.statusOf("locale", cell.subject),
    });
  }
  for (const locale of tenantLocales) {
    const code = locale.locale_code.toLowerCase();
    if (!rows.has(code)) {
      rows.set(code, {
        key: `locale:${locale.locale_code}`,
        name: locale.locale_name,
        code: locale.locale_code,
        status: evidence.statusOf("locale", locale.locale_code),
      });
    }
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function LanguageChoice({
  rows,
  current,
  disabled,
  onSelect,
}: {
  rows: EvidenceRow[];
  current: string | undefined;
  disabled: boolean;
  onSelect: (code: string) => void;
}) {
  const choices = rows.filter((r) => r.status === "EVIDENCED");
  const currentIsChoice = choices.some((c) => c.code === current);
  // A single evidenced language that is already in use offers no choice.
  if (choices.length === 0 || (choices.length === 1 && currentIsChoice)) return null;
  return (
    <TextField
      select
      size="small"
      label="Language"
      value={currentIsChoice ? current : ""}
      disabled={disabled}
      onChange={(e) => onSelect(e.target.value)}
      helperText="Only languages evidenced by the release profile can be chosen."
      sx={{ maxWidth: 420 }}
    >
      {choices.map((c) => (
        <MenuItem key={c.code} value={c.code}>
          {c.name}
        </MenuItem>
      ))}
    </TextField>
  );
}

export default function LocaleSettingsPage() {
  const online = useOnlineStatus();
  const evidence = useProfileEvidenceCells();
  const {
    supportedLocales,
    userPreference,
    currentLocale,
    isLoading,
    error,
    retry,
    updatePreference,
    isUpdating,
  } = useLocale();
  const selection = useTenantCountryProfile();
  const countryProfile = selection.data?.profile ?? null;
  // Profile-dependent tools appear only for a usable (EVIDENCED) profile; a
  // PROPOSAL, RETIRED or unrecognised profile exposes none of them.
  const usable = countryProfile !== null && isSelectableStatus(countryProfile.status);

  let body: ReactNode;
  if (evidence.state !== "ready") {
    body = (
      <ProfileEvidenceGate evidence={evidence} loadingLabel="Loading language evidence">
        {null}
      </ProfileEvidenceGate>
    );
  } else if (isLoading) {
    body = <CohortLoading label="Loading your locale settings" />;
  } else if (error) {
    body = <CohortError kind={classifyCohortError(error)} onRetry={retry} />;
  } else {
    const rows = languageRows(evidence, supportedLocales);
    body = (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Typography variant="body2">{profileLine(evidence.profile)}</Typography>
        <Paper variant="outlined" component="section" aria-label="Language choice" sx={{ p: 2 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography variant="body2">
              Current language: <strong>{currentLocale ?? "Not set"}</strong>
            </Typography>
            <LanguageChoice
              rows={rows}
              current={currentLocale}
              disabled={isUpdating}
              onSelect={(code) => updatePreference({ locale_code: code })}
            />
          </Box>
        </Paper>
        <EvidenceCellTable
          id="languages"
          title="Languages"
          rows={rows}
          emptyMessage="The release profile names no language. No language is available yet."
        />
        <LocaleFormatPreferences
          values={userPreference}
          disabled={isUpdating}
          onChange={(update) => updatePreference(update)}
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader title="Country and locale" description="Country profile, language, time zone, currency and labels" />
      <CountryProfileCard />
      {evidence.state !== "offline" && <OnlineOnlyNotice offline={false} />}
      <Typography variant="body2" role="note">
        The draft profile is English-only. Other languages stay not yet available until their
        login and recovery journeys pass locale admission.
      </Typography>
      {body}
      {selection.isSuccess && (
        <Card variant="outlined">
          <CardContent>
            <LocaleFormatsPanel
              key={`${selection.data?.timezone ?? ""}|${selection.data?.currency ?? ""}`}
              selection={selection.data ?? null}
            />
          </CardContent>
        </Card>
      )}
      {usable && countryProfile && (
        <>
          <Card variant="outlined">
            <CardContent>
              <ContactTryOutPanel profile={countryProfile} />
            </CardContent>
          </Card>
          <Card variant="outlined">
            <CardContent>
              <LabelSetEditor labelSets={countryProfile.label_sets} />
            </CardContent>
          </Card>
        </>
      )}
      {online && (
        <Card variant="outlined">
          <CardContent>
            <UserDisplayPreferences />
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
