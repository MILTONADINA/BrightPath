import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  EMPTY_AUDIT_FILTERS,
  auditErrorCode,
  fetchAuditEvents,
  validateAuditFilters,
  type DurableAuditFilters,
} from "./durableAuditApi";
import {
  AUDIT_EMPTY_COPY,
  AUDIT_OFFLINE_COPY,
  AUDIT_PARTIAL_COPY,
  auditDeniedMessage,
  auditErrorMessage,
  hasCompletenessGap,
  isAuditDenied,
} from "./durableAuditPresentation";
import { DurableAuditFiltersForm } from "./DurableAuditFiltersForm";
import { DurableAuditResultsTable } from "./DurableAuditResultsTable";

/**
 * Audit search (feature 15, FR-002 / US-15.1) for school administrators and
 * platform operators. Reads GET /audit/events through the backend only; the
 * backend authorizes, scopes and records the read itself. Metadata only: the
 * table never shows payloads. Online-only: no cache is replayed offline.
 *
 * Pagination is keyset: `cursors[i]` is the cursor that produced page i, so
 * "Previous" pops back without the backend needing an offset.
 */
export default function DurableAuditSearchPage() {
  const isOnline = useOnlineStatus();
  const [draft, setDraft] = useState<DurableAuditFilters>(EMPTY_AUDIT_FILTERS);
  const [applied, setApplied] = useState<DurableAuditFilters | null>(null);
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const pageIndex = cursors.length - 1;
  const cursor = cursors[pageIndex];

  const events = useQuery({
    queryKey: ["audit", "durable-events", applied, cursor],
    queryFn: () => fetchAuditEvents(applied as DurableAuditFilters, cursor),
    enabled: applied !== null && isOnline,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  // Move focus to the results heading once a search or page change settles.
  useEffect(() => {
    if (applied && events.isFetched && !events.isFetching) {
      resultsHeadingRef.current?.focus();
    }
  }, [applied, cursor, events.isFetched, events.isFetching]);

  const submit = () => {
    const message = validateAuditFilters(draft);
    setValidationMessage(message);
    if (message) return;
    setApplied({ ...draft });
    setCursors([null]);
  };

  const reset = () => {
    setDraft(EMPTY_AUDIT_FILTERS);
    setValidationMessage(null);
    setApplied(null);
    setCursors([null]);
  };

  const errorCode = events.isError ? auditErrorCode(events.error) : null;
  const denied = events.isError && isAuditDenied(errorCode);
  const page = events.data;
  const rows = page?.data ?? [];
  const nextCursor = page?.meta.has_more ? page.meta.next_cursor : null;

  return (
    <Box sx={{ p: 3 }} component="main" aria-labelledby="audit-search-title">
      <Typography id="audit-search-title" variant="h4" component="h1" gutterBottom>
        Audit search
      </Typography>
      <Typography variant="body2" sx={{ mb: 2 }}>
        Search recorded audit entries by date range, operation and principal. Only
        metadata is shown; entry contents are never displayed. Your search is itself
        recorded.
      </Typography>

      {!isOnline && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          {AUDIT_OFFLINE_COPY}. Audit search needs a connection; nothing is shown from
          a saved copy.
        </Alert>
      )}

      <Paper sx={{ p: 2, mb: 3 }}>
        <DurableAuditFiltersForm
          draft={draft}
          validationMessage={validationMessage}
          disabled={!isOnline || events.isFetching}
          onChange={setDraft}
          onSubmit={submit}
          onReset={reset}
        />
      </Paper>

      <Typography
        id="audit-results-title"
        ref={resultsHeadingRef}
        tabIndex={-1}
        variant="h6"
        component="h2"
        sx={{ mb: 1, outline: "none", "&:focus-visible": { outline: "2px solid", outlineOffset: 2 } }}
      >
        Results
      </Typography>

      <Box aria-live="polite" aria-busy={events.isFetching}>
        {applied === null && (
          <Alert severity="info">Set the filters and choose Search to see audit entries.</Alert>
        )}

        {applied !== null && isOnline && events.isLoading && (
          <Box role="status" sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <CircularProgress size={20} aria-hidden="true" /> Loading audit entries
          </Box>
        )}

        {applied !== null && isOnline && denied && (
          <Alert severity="warning" role="alert">
            Access denied. {auditDeniedMessage(errorCode)}
          </Alert>
        )}

        {applied !== null && isOnline && events.isError && !denied && (
          <Alert
            severity="error"
            role="alert"
            action={
              <Button color="inherit" sx={{ minHeight: 48 }} onClick={() => void events.refetch()}>
                Try again
              </Button>
            }
          >
            {auditErrorMessage(errorCode)}
          </Alert>
        )}

        {isOnline && page && !events.isError && (
          <>
            {hasCompletenessGap(page.meta) && (
              <Alert severity="warning" role="status" sx={{ mb: 2 }}>
                {AUDIT_PARTIAL_COPY}
                {page.meta.completeness_gap?.reason ? ` ${page.meta.completeness_gap.reason}` : ""}
              </Alert>
            )}
            {rows.length === 0 ? (
              <Alert severity="info" role="status">
                {AUDIT_EMPTY_COPY}
              </Alert>
            ) : (
              <Paper>
                <DurableAuditResultsTable rows={rows} />
              </Paper>
            )}
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ mt: 2 }}
              component="nav"
              aria-label="Audit results pages"
            >
              <Button
                variant="outlined"
                sx={{ minHeight: 48, minWidth: 48 }}
                disabled={pageIndex === 0 || events.isFetching || !isOnline}
                onClick={() => setCursors((prev) => prev.slice(0, -1))}
              >
                Previous page
              </Button>
              <Typography variant="body2" aria-live="polite">
                Page {pageIndex + 1}
                {rows.length > 0 ? ` · ${rows.length} entries` : ""}
              </Typography>
              <Button
                variant="outlined"
                sx={{ minHeight: 48, minWidth: 48 }}
                disabled={!nextCursor || events.isFetching || !isOnline}
                onClick={() => nextCursor && setCursors((prev) => [...prev, nextCursor])}
              >
                Next page
              </Button>
            </Stack>
          </>
        )}
      </Box>
    </Box>
  );
}
