/**
 * Country Preset Page (feature 08 FR-001, US-08.1, Screen Requirements:
 * country / preset / locale settings). Shows the tenant's configured country
 * preset and, for its country, the preset itself, its language and every
 * provider, whether the release profile evidences it ("Evidenced") or not
 * ("Not yet available"; a missing cell is never available, never "coming
 * soon"). Feature 11: the selected country profile card is shown first and
 * is the authority for phone, address and name rules; the legacy preset is
 * inventory, not an evidenced country profile (FR-004). Read-only and online-only: no control renders because no preset or
 * provider operation is enabled by feature 08 (INV-TRUTH-003, FR-006).
 */
import type { ReactNode } from "react";
import Alert from "@mui/material/Alert";
import { CountryProfileCard } from "@/features/country-profiles/CountryProfileCard";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useCountryPreset } from "@/hooks/useCountryPreset";
import { classifyCohortError } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { useProfileEvidenceCells } from "@/hooks/cohort-profiles/useProfileEvidenceCells";
import {
  OnlineOnlyNotice,
  ProfileEvidenceGate,
} from "@/components/cohort-profiles/ProfileEvidenceGate";
import { profileLine } from "@/components/cohort-profiles/ProfileEvidenceGate.helpers";
import { EvidenceStatusChip } from "@/components/cohort-profiles/EvidenceStatusChip";
import {
  EvidenceCellTable,
  type EvidenceRow,
} from "@/components/cohort-profiles/EvidenceCellTable";
import {
  CohortEmpty,
  CohortError,
  CohortLoading,
} from "@/pages/platform/cohort-profiles/CohortProfileStates";

function DetailRow({ label, value, status }: { label: string; value: ReactNode; status?: ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        py: 1,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Box component="dd" sx={{ m: 0, display: "flex", alignItems: "center", gap: 1 }}>
        <Typography component="span" sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>
          {value}
        </Typography>
        {status}
      </Box>
    </Box>
  );
}

export default function CountryPresetPage() {
  const { profile } = useAuth();
  const { preset, isLoading, error, reload } = useCountryPreset(profile?.tenant_id ?? undefined);
  const evidence = useProfileEvidenceCells();

  let body: ReactNode;
  if (evidence.state !== "ready") {
    body = <ProfileEvidenceGate evidence={evidence} loadingLabel="Loading country evidence">{null}</ProfileEvidenceGate>;
  } else if (isLoading) {
    body = <CohortLoading label="Loading country preset" />;
  } else if (error) {
    body = <CohortError kind={classifyCohortError(error)} onRetry={() => void reload()} />;
  } else if (!preset) {
    body = (
      <CohortEmpty
        title="No country preset configured"
        message="This organisation has no country preset. Nothing is shown as available."
      />
    );
  } else {
    const countryCode = preset.country_code.toUpperCase();
    const presetStatus =
      evidence.isEvidenced("preset", preset.id) || evidence.isEvidenced("preset", countryCode)
        ? "EVIDENCED"
        : "UNAVAILABLE";
    const languageStatus = preset.language
      ? evidence.statusOf("locale", preset.language)
      : "UNAVAILABLE";
    const providerRows: EvidenceRow[] = evidence.cellsOf("provider").map((cell) => ({
      key: `provider:${cell.subject}`,
      name: cell.label,
      code: cell.subject,
      status: evidence.statusOf("provider", cell.subject),
    }));

    body = (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
        <Typography variant="body2">{profileLine(evidence.profile)}</Typography>
        <Paper variant="outlined" component="section" aria-labelledby="preset-heading" sx={{ p: 2 }}>
          <Typography id="preset-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
            Country preset
          </Typography>
          <Box component="dl" sx={{ m: 0 }}>
            <DetailRow
              label="Country"
              value={`${preset.country_name || preset.name} (${countryCode})`}
              status={<EvidenceStatusChip status={evidence.statusOf("country", countryCode)} />}
            />
            <DetailRow
              label="Preset"
              value={preset.name || countryCode}
              status={<EvidenceStatusChip status={presetStatus} />}
            />
            <DetailRow
              label="Language"
              value={preset.language || "Not specified"}
              status={<EvidenceStatusChip status={languageStatus} />}
            />
            <DetailRow label="Currency" value={preset.currency || "Not specified"} />
            <DetailRow label="Time zone" value={preset.timezone || "Not specified"} />
            <DetailRow label="Date format" value={preset.formats?.date || "Not specified"} />
            <DetailRow label="Grading system" value={preset.grading_system || "Not specified"} />
          </Box>
        </Paper>
        <EvidenceCellTable
          id="providers"
          title="Providers"
          rows={providerRows}
          emptyMessage="The release profile lists no provider. No provider is available."
        />
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Country settings"
        description="Your country preset and what the release profile evidences for it"
      />
      {evidence.state !== "offline" && <OnlineOnlyNotice offline={false} />}
      <CountryProfileCard />
      <Alert severity="info">
        The country preset values below are shown for reference and do not decide which phone
        numbers, addresses or names are accepted.
      </Alert>
      {body}
    </Box>
  );
}
