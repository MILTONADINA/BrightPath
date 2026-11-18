/**
 * Feature 58 asset journey workspace (/admin/asset-journeys).
 * Information architecture: Assets -> Acquisitions, Assignments, Maintenance,
 * Disposals, Reports; Stock -> Advisories. The portal is online-only: nothing
 * is cached for offline use or queued for replay. Every panel shows its own
 * loading, empty, error-with-retry and denied state; "denied" is decided by
 * the server's disabled-operation `code`, never by HTTP status.
 */
import { Suspense, lazy, useState, type ComponentType } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import AcquisitionBoard from "./AcquisitionBoard";
import AdvisoriesPanel from "./AdvisoriesPanel";
import AssignmentsPanel from "./AssignmentsPanel";

/** Props every journey panel receives, including the aftercare panels (group g3). */
export interface AsjPanelProps {
  organizationId: string;
  online: boolean;
}

type PanelModule = Promise<{ default: ComponentType<AsjPanelProps> }>;
const MaintenancePanel = lazy(() => import("./aftercare/MaintenancePanel") as unknown as PanelModule);
const DisposalPanel = lazy(() => import("./aftercare/DisposalPanel") as unknown as PanelModule);
const ReportsPanel = lazy(() => import("./aftercare/ReportsPanel") as unknown as PanelModule);

export const ASJ_TABS = [
  { key: "acquisitions", label: "Acquisitions" },
  { key: "assignments", label: "Assignments" },
  { key: "maintenance", label: "Maintenance" },
  { key: "disposals", label: "Disposals" },
  { key: "reports", label: "Reports" },
  { key: "advisories", label: "Stock advisories" },
] as const;
type TabKey = (typeof ASJ_TABS)[number]["key"];

function PanelFallback() {
  return (
    <Box aria-busy="true" aria-label="Loading">
      <Skeleton variant="text" width="40%" />
      <Skeleton variant="rectangular" height={160} sx={{ mt: 1 }} />
    </Box>
  );
}

export default function AssetJourneysWorkspace() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId() ?? "";
  const online = useOnlineStatus();
  const [tab, setTab] = useState<TabKey>("acquisitions");

  const panelProps: AsjPanelProps = { organizationId, online };

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Assets and stock
      </Typography>
      <Alert severity={online ? "info" : "warning"} sx={{ mb: 2 }} role={online ? undefined : "alert"}>
        {online
          ? "Asset journeys work online only. Nothing is stored on this device or queued for later."
          : "You are offline. Asset journeys need a connection; nothing you do now is saved or queued."}
      </Alert>
      {!organizationId ? (
        <Alert severity="info">Your account is not linked to a school, so asset journeys are not available.</Alert>
      ) : (
        <>
          <Tabs
            value={tab}
            onChange={(_, v: TabKey) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Asset journey sections"
            sx={{ borderBottom: 1, borderColor: "divider", mb: 2 }}
          >
            {ASJ_TABS.map((t) => (
              <Tab
                key={t.key}
                value={t.key}
                label={t.label}
                id={`asj-tab-${t.key}`}
                aria-controls={`asj-tabpanel-${t.key}`}
                sx={{ minHeight: 48 }}
              />
            ))}
          </Tabs>
          <Box role="tabpanel" id={`asj-tabpanel-${tab}`} aria-labelledby={`asj-tab-${tab}`}>
            <Suspense fallback={<PanelFallback />}>
              {tab === "acquisitions" && <AcquisitionBoard {...panelProps} />}
              {tab === "assignments" && <AssignmentsPanel {...panelProps} />}
              {tab === "maintenance" && <MaintenancePanel {...panelProps} />}
              {tab === "disposals" && <DisposalPanel {...panelProps} />}
              {tab === "reports" && <ReportsPanel {...panelProps} />}
              {tab === "advisories" && <AdvisoriesPanel organizationId={organizationId} />}
            </Suspense>
          </Box>
        </>
      )}
    </Box>
  );
}
