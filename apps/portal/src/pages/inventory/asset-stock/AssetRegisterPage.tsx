import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { fetchAssetRegister, type RegisterQuery } from "@/lib/api/assetStockModel";
import { AssetRegisterTable } from "./AssetRegisterTable";
import { EmptyState, LoadingRows, OnlineOnlyBanner, QueryError } from "./AssetStockStates";

/** Class vocabulary of backend asset-class-enablement.helper.ts (FR-001). */
const CLASS_OPTIONS = [
  { value: "", label: "All classes" },
  { value: "ORDINARY_FURNITURE", label: "Ordinary furniture" },
  { value: "MEDICAL", label: "Medical" },
  { value: "LABORATORY", label: "Laboratory" },
  { value: "FOOD", label: "Food" },
  { value: "HAZARDOUS", label: "Hazardous" },
];

/**
 * Feature 59 US-59.2 asset register (GET /assets/register). Keyset pages are
 * appended with "Load more"; the completeness banner states how many of the
 * matching rows are on screen. A specialist class filter shows the denied state.
 */
export default function AssetRegisterPage() {
  const [classCode, setClassCode] = useState("");
  const [organizationId, setOrganizationId] = useState("");
  const filters: RegisterQuery = {
    ...(classCode ? { classCode } : {}),
    ...(organizationId ? { organizationId } : {}),
  };
  const query = useInfiniteQuery({
    queryKey: ["asset-register", classCode, organizationId],
    queryFn: ({ pageParam }) =>
      fetchAssetRegister({ ...filters, limit: 25, ...(pageParam ? { cursor: pageParam } : {}) }),
    initialPageParam: "" as string,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const total = query.data?.pages[query.data.pages.length - 1]?.completeness.total ?? 0;
  const schools = useMemo(() => [...new Set(rows.map((r) => r.organization_id))], [rows]);

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Asset register
      </Typography>
      <OnlineOnlyBanner />
      <Paper sx={{ p: 2 }}>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 2 }}>
          <TextField
            select
            size="small"
            label="Class"
            value={classCode}
            onChange={(e) => setClassCode(e.target.value)}
            sx={{ minWidth: 200 }}
          >
            {CLASS_OPTIONS.map((o) => (
              <MenuItem key={o.value} value={o.value}>
                {o.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="School"
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All my schools</MenuItem>
            {schools.map((id) => (
              <MenuItem key={id} value={id}>
                {id.slice(0, 8)}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        {query.isPending ? (
          <LoadingRows label="Loading assets" />
        ) : query.isError ? (
          <QueryError error={query.error} onRetry={() => void query.refetch()} what="the asset register" />
        ) : rows.length === 0 ? (
          <EmptyState message="No assets registered" />
        ) : (
          <>
            <Alert severity="info" sx={{ mb: 2 }} role="status" aria-live="polite">
              Showing {rows.length} rows of {total}. Values are shown per currency and never added together.
            </Alert>
            <AssetRegisterTable rows={rows} />
            {query.hasNextPage ? (
              <Box sx={{ mt: 2, textAlign: "center" }}>
                <Button
                  variant="outlined"
                  onClick={() => void query.fetchNextPage()}
                  disabled={query.isFetchingNextPage}
                >
                  {query.isFetchingNextPage ? "Loading..." : "Load more"}
                </Button>
              </Box>
            ) : null}
          </>
        )}
      </Paper>
    </Box>
  );
}
