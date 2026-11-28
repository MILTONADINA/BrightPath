/**
 * Telemetry stance and provider list from the release profile (feature 08
 * FR-004, acceptance BP-BLUEPRINT-0455-R03-AC-001 and
 * BP-BLUEPRINT-0433-FRESH028-AC-001; Screen Requirements: privacy settings).
 *
 * Operational telemetry, product analytics, crash diagnostics and session
 * replay are four separate inventories. Each shows only its own approval: one
 * inventory never borrows another's, and a missing cell is "Not approved".
 * No analytics, crash or replay toggle renders. Even an approved inventory
 * shows no toggle, because no feature-08 operation lets a user change it
 * (INV-TRUTH-003); the SDK default never decides.
 *
 * OPEN QUESTION: the claims projection has no fixed telemetry dimension; the
 * "telemetry" and "signal_inventory" dimensions are read with the backend
 * inventory types (OPERATIONS, ANALYTICS, CRASH, REPLAY) as subjects. With
 * none present every inventory is not approved (deny by default).
 */
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useProfileEvidenceCells } from "@/hooks/cohort-profiles/useProfileEvidenceCells";
import {
  OnlineOnlyNotice,
  ProfileEvidenceGate,
} from "./ProfileEvidenceGate";
import { profileLine } from "./ProfileEvidenceGate.helpers";
import { EvidenceStatusChip } from "./EvidenceStatusChip";
import { APPROVAL_STATUS_LABEL } from "./EvidenceStatusChip.helpers";
import { EvidenceCellTable, type EvidenceRow } from "./EvidenceCellTable";

const TELEMETRY_INVENTORIES = [
  {
    subject: "OPERATIONS",
    label: "Operational telemetry",
    purpose: "Bounded, redacted service signals that tell operators a journey is failing.",
  },
  {
    subject: "ANALYTICS",
    label: "Product analytics",
    purpose: "Usage events about how the product is used.",
  },
  {
    subject: "CRASH",
    label: "Crash diagnostics",
    purpose: "Error reports when the app fails.",
  },
  {
    subject: "REPLAY",
    label: "Session replay",
    purpose: "Recordings of screen interaction.",
  },
] as const;

export function TelemetryStanceSection() {
  const evidence = useProfileEvidenceCells();

  const providerRows: EvidenceRow[] =
    evidence.state === "ready"
      ? evidence.cellsOf("provider").map((cell) => ({
          key: `provider:${cell.subject}`,
          name: cell.label,
          code: cell.subject,
          status: evidence.statusOf("provider", cell.subject),
        }))
      : [];

  return (
    <Paper variant="outlined" component="section" aria-labelledby="telemetry-heading" sx={{ p: 2 }}>
      <Typography id="telemetry-heading" variant="h6" component="h2">
        Telemetry and providers
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        What the release profile approves. Each inventory is approved on its own; nothing here can
        be switched on.
      </Typography>
      {evidence.state !== "offline" && <OnlineOnlyNotice offline={false} />}
      <Box sx={{ mt: 2 }}>
        <ProfileEvidenceGate evidence={evidence} loadingLabel="Loading telemetry stance">
          <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <Typography variant="body2">{profileLine(evidence.profile)}</Typography>
            <Box
              component="ul"
              aria-label="Telemetry inventories"
              sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1.5 }}
            >
              {TELEMETRY_INVENTORIES.map((inventory) => (
                <Box
                  component="li"
                  key={inventory.subject}
                  data-inventory={inventory.subject}
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1,
                    p: 1.5,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 2,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }}>{inventory.label}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {inventory.purpose}
                    </Typography>
                  </Box>
                  <EvidenceStatusChip
                    status={evidence.statusOf("telemetry", inventory.subject)}
                    labels={APPROVAL_STATUS_LABEL}
                  />
                </Box>
              ))}
            </Box>
            <EvidenceCellTable
              id="privacy-providers"
              title="Providers"
              rows={providerRows}
              emptyMessage="The release profile lists no provider. No provider is available."
            />
          </Box>
        </ProfileEvidenceGate>
      </Box>
    </Paper>
  );
}
