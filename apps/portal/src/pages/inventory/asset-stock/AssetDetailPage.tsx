import { useState } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Typography from "@mui/material/Typography";
import { fetchAssetById } from "@/lib/api/assets";
import { LoadingRows, OnlineOnlyBanner, QueryError } from "./AssetStockStates";
import { ConditionHistoryTab } from "./ConditionHistoryTab";
import { CustodyTab } from "./CustodyTab";
import { EvidenceTab } from "./EvidenceTab";
import { MaintenanceTab } from "./MaintenanceTab";
import { ValuationTab } from "./ValuationTab";
import { OwnershipTransferDialog, TransferCustodyDialog } from "./AssetTransferDialogs";

type TabKey = "custody" | "condition" | "evidence" | "maintenance" | "valuation";
const TABS: { key: TabKey; label: string }[] = [
  { key: "custody", label: "Custody" },
  { key: "condition", label: "Condition and location" },
  { key: "evidence", label: "Evidence" },
  { key: "maintenance", label: "Maintenance" },
  { key: "valuation", label: "Valuation" },
];

/**
 * Feature 59 US-59.2 asset detail. Custody (append-only timeline), versioned
 * condition and location (FR-004), evidence references by private file id
 * (FR-005), maintenance and valuation are separate tabs. "Transfer custody" and "Request ownership
 * transfer" are separate actions: a custody handover never changes the legal
 * owner (FR-007/FR-008).
 */
export default function AssetDetailPage() {
  const { assetId = "" } = useParams<{ assetId: string }>();
  const [tab, setTab] = useState<TabKey>("custody");
  const [dialog, setDialog] = useState<"custody" | "ownership" | null>(null);
  const asset = useQuery({
    queryKey: ["asset-detail", assetId],
    queryFn: () => fetchAssetById(assetId),
    enabled: assetId !== "",
    retry: false,
  });
  const record = asset.data as
    | (Record<string, unknown> & { asset_name?: string; asset_code?: string })
    | undefined;
  const organizationId = typeof record?.organization_id === "string" ? record.organization_id : null;
  const custodyVersion = typeof record?.custody_version === "number" ? record.custody_version : null;

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <OnlineOnlyBanner />
      {asset.isPending ? (
        <LoadingRows rows={3} label="Loading asset" />
      ) : asset.isError ? (
        <QueryError error={asset.error} onRetry={() => void asset.refetch()} what="this asset" />
      ) : (
        <>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{ mb: 2, justifyContent: "space-between", alignItems: { sm: "center" } }}
          >
            <Box>
              <Typography variant="h4" component="h1">
                {record?.asset_name ?? "Asset"}
              </Typography>
              <Typography color="text.secondary">{record?.asset_code}</Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                onClick={() => setDialog("custody")}
                disabled={!organizationId || custodyVersion === null}
              >
                Transfer custody
              </Button>
              <Button variant="outlined" onClick={() => setDialog("ownership")}>
                Request ownership transfer
              </Button>
            </Stack>
          </Stack>
          <Paper>
            <Tabs
              value={tab}
              onChange={(_, value: TabKey) => setTab(value)}
              aria-label="Asset sections"
              variant="scrollable"
            >
              {TABS.map((t) => (
                <Tab
                  key={t.key}
                  value={t.key}
                  label={t.label}
                  id={`asset-tab-${t.key}`}
                  aria-controls={`asset-panel-${t.key}`}
                />
              ))}
            </Tabs>
            <Box
              role="tabpanel"
              id={`asset-panel-${tab}`}
              aria-labelledby={`asset-tab-${tab}`}
              sx={{ p: 2 }}
            >
              {tab === "custody" ? <CustodyTab assetId={assetId} /> : null}
              {tab === "condition" ? <ConditionHistoryTab assetId={assetId} /> : null}
              {tab === "evidence" ? <EvidenceTab assetId={assetId} /> : null}
              {tab === "maintenance" ? <MaintenanceTab assetId={assetId} /> : null}
              {tab === "valuation" ? <ValuationTab assetId={assetId} /> : null}
            </Box>
          </Paper>
          {dialog === "custody" && organizationId && custodyVersion !== null ? (
            <TransferCustodyDialog
              assetId={assetId}
              sourceOrganizationId={organizationId}
              baseCustodyVersion={custodyVersion}
              onClose={() => setDialog(null)}
            />
          ) : null}
          {dialog === "ownership" ? (
            <OwnershipTransferDialog assetId={assetId} onClose={() => setDialog(null)} />
          ) : null}
        </>
      )}
    </Box>
  );
}
