/**
 * Feature 61 FR-007 - optional read-only platform-operator census view
 * (Screen Requirements, "Platform operator view"). Mounted at
 * /platform/coverage behind the platform-operator route guard; the backend
 * (platform admin only) remains the authority. The view is online-only: the
 * gate is re-read on every visit, never kept as current (evaluatedAt shown).
 * Not part of FIRST_SCHOOL_PORTAL_V1.
 */
import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {
  COVERAGE_CENSUS_PAGE_SIZE,
  classifyCoverageCensusError,
  fetchCoverageCensus,
  type CoverageCensusResponse,
} from "./coverage-census-api";
import { CoverageCountsTable, CoverageGateSummary, CoverageOpenReasonsTable } from "./CoverageCensusTables";

export function isEmptyCensus(census: CoverageCensusResponse | undefined | null): boolean {
  if (!census || typeof census !== "object" || !census.counts) return true;
  return census.counts.required_cells === 0 && (census.openReasons ?? []).length === 0;
}

function CoverageCensusSkeleton() {
  return (
    <Box data-testid="coverage-census-loading" aria-busy="true" aria-live="polite">
      <Typography component="span" sx={visuallyHidden}>
        Loading census
      </Typography>
      <Skeleton variant="text" width="40%" height={32} />
      <Skeleton variant="rectangular" height={160} sx={{ my: 2 }} />
      <Skeleton variant="rectangular" height={240} />
    </Box>
  );
}

const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

export default function CoverageCensusPage() {
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const pageIndex = cursors.length - 1;
  const cursor = cursors[pageIndex];
  const limit = COVERAGE_CENSUS_PAGE_SIZE;

  const query = useQuery({
    queryKey: ["platform", "coverage", "census", limit, cursor],
    queryFn: () => fetchCoverageCensus(limit, cursor),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  let body: ReactNode;
  if (query.isLoading) {
    body = <CoverageCensusSkeleton />;
  } else if (query.isError) {
    body =
      classifyCoverageCensusError(query.error) === "denied" ? (
        <Alert severity="warning" role="alert" data-testid="coverage-census-denied">
          <AlertTitle>Access denied</AlertTitle>
          This view is restricted to platform operators.
        </Alert>
      ) : (
        <Alert
          severity="error"
          role="alert"
          data-testid="coverage-census-error"
          action={
            <Button color="inherit" size="small" onClick={() => void query.refetch()}>
              Retry
            </Button>
          }
        >
          <AlertTitle>Census could not be read</AlertTitle>
          The coverage census request failed. No gate value is shown.
        </Alert>
      );
  } else if (isEmptyCensus(query.data)) {
    body = (
      <Typography data-testid="coverage-census-empty" color="text.secondary">
        No census loaded
      </Typography>
    );
  } else {
    const census = query.data as CoverageCensusResponse;
    const next = census.page?.next ?? null;
    body = (
      <Box data-testid="coverage-census-table">
        <CoverageGateSummary census={census} />
        <CoverageCountsTable counts={census.counts} />
        <CoverageOpenReasonsTable reasons={census.openReasons ?? []} offset={pageIndex * limit} />
        <Stack direction="row" spacing={2} sx={{ mt: 2 }} component="nav" aria-label="Open reasons pages">
          <Button
            variant="outlined"
            disabled={pageIndex === 0}
            onClick={() => setCursors((c) => c.slice(0, -1))}
          >
            Previous page
          </Button>
          <Typography sx={{ alignSelf: "center" }}>Page {pageIndex + 1}</Typography>
          <Button
            variant="outlined"
            disabled={next === null}
            onClick={() => next !== null && setCursors((c) => [...c, next])}
          >
            Next page
          </Button>
        </Stack>
      </Box>
    );
  }

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" gutterBottom>
        Full-platform coverage census
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Read-only operator view of the full-platform completion gate. A release profile result never
        closes this gate.
      </Typography>
      {body}
    </Box>
  );
}
