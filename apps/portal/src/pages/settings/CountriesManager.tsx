/**
 * Countries Manager (feature 08 FR-001, US-08.1, Screen Requirements:
 * country / preset / locale settings). All 54 African countries stay listed
 * as engineering scope; each one reads "Evidenced" or "Not yet available"
 * from the release-profile claim cells (GET /profile/claims). A country with
 * no cell is not yet available. Read-only and online-only: no add, enable or
 * request control exists because no such operation is enabled (INV-TRUTH-003).
 */
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { ALL_AFRICAN_COUNTRIES } from "@/lib/constants/countries";
import { useProfileEvidenceCells } from "@/hooks/cohort-profiles/useProfileEvidenceCells";
import {
  OnlineOnlyNotice,
  ProfileEvidenceGate,
} from "@/components/cohort-profiles/ProfileEvidenceGate";
import { profileLine } from "@/components/cohort-profiles/ProfileEvidenceGate.helpers";
import {
  EvidenceCellTable,
  type EvidenceRow,
} from "@/components/cohort-profiles/EvidenceCellTable";
import { CohortEmpty } from "@/pages/platform/cohort-profiles/CohortProfileStates";

const REFERENCE = new Map(ALL_AFRICAN_COUNTRIES.map((c) => [c.code.toUpperCase(), c]));

export default function CountriesManager() {
  const evidence = useProfileEvidenceCells();
  const cells = evidence.state === "ready" ? evidence.cellsOf("country") : [];

  const rows: EvidenceRow[] = cells.map((cell) => {
    const reference = REFERENCE.get(cell.subject.toUpperCase());
    return {
      key: `country:${cell.subject}`,
      name: cell.label,
      code: cell.subject,
      status: evidence.statusOf("country", cell.subject),
      extra: [reference?.currency ?? "-", reference?.phoneCode || "-"],
    };
  });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Countries"
        description="Every African country stays in scope. Only evidenced countries are available."
      />
      {evidence.state !== "offline" && <OnlineOnlyNotice offline={false} />}
      <ProfileEvidenceGate evidence={evidence} loadingLabel="Loading country evidence">
        {rows.length === 0 ? (
          <CohortEmpty
            title="No country cells"
            message="The release profile lists no country. No country is available until one is evidenced."
          />
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Typography variant="body2">{profileLine(evidence.profile)}</Typography>
            <EvidenceCellTable
              id="countries"
              title="Countries"
              rows={rows}
              extraColumns={["Currency", "Phone code"]}
              emptyMessage="No country cell exists."
            />
          </Box>
        )}
      </ProfileEvidenceGate>
    </Box>
  );
}
