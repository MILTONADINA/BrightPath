/**
 * Feature 18 FR-007 / FR-022: view the as-of settlement report.
 *
 * States: loading, empty, partial (always announced), stale (refresh failed
 * or as-of not applied yet), error with request id, offline and denied.
 * Next pages keep the loaded report's as-of time, so every page belongs to
 * the same cohort and totals never change between pages (FR-012).
 */
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getLedgerReport } from '@/lib/api/financial/finance-adjustments/client';
import { offlineFailure, type FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import type { LedgerReport } from '@/lib/api/financial/finance-adjustments/types';
import { AdjustmentsPageShell, EmptyState, FailureNotice, LoadingState } from './components/AdjustmentsStatus';
import { TextInput } from './components/FormFields';
import { isIsoInstant } from './components/money-format-helper';
import { ReportCurrencyGroups } from './components/ReportCurrencyGroups';
import { ReportRowsTable, ReportSummary, StaleNotice } from './components/ReportSummary';

const PAGE_SIZE = 25;

export default function LedgerReportsPage() {
  const online = useOnlineStatus();
  const [asOfInput, setAsOfInput] = useState('');
  const [asOfError, setAsOfError] = useState<string | undefined>();
  const [appliedAsOf, setAppliedAsOf] = useState('');
  const [report, setReport] = useState<LedgerReport | null>(null);
  const [cursors, setCursors] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<FinanceAdjustmentsFailure | null>(null);
  const [stale, setStale] = useState(false);

  const load = useCallback(
    async (asOf: string, after: string | undefined, nextCursors: string[]) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setFailure(offlineFailure());
        setStale(true);
        return;
      }
      setLoading(true);
      setFailure(null);
      const result = await getLedgerReport('settlements', {
        limit: PAGE_SIZE,
        ...(asOf ? { as_of: asOf } : {}),
        ...(after ? { after } : {}),
      });
      setLoading(false);
      if (result.ok) {
        setReport(result.value);
        setCursors(nextCursors);
        setStale(false);
      } else {
        setFailure(result.failure);
        setStale(true);
      }
    },
    [],
  );

  useEffect(() => {
    void load('', undefined, []);
  }, [load]);

  const show = (event: FormEvent) => {
    event.preventDefault();
    const value = asOfInput.trim();
    if (value && !isIsoInstant(value)) {
      setAsOfError('Enter an ISO 8601 time with its offset, for example 2026-11-30T23:59:59Z, or leave it empty for now.');
      return;
    }
    setAsOfError(undefined);
    setAppliedAsOf(value);
    void load(value, undefined, []);
  };

  const nextPage = () => {
    if (!report?.next_cursor) return;
    void load(report.as_of, report.next_cursor, [...cursors, report.next_cursor]);
  };

  const previousPage = () => {
    if (!report || cursors.length === 0) return;
    const back = cursors.slice(0, -1);
    void load(report.as_of, back[back.length - 1], back);
  };

  const denied = failure?.kind === 'denied';
  const asOfPending = report !== null && asOfInput.trim() !== appliedAsOf;

  return (
    <AdjustmentsPageShell
      id="ledger-reports-title"
      title="Settlement report"
      description="Totals by currency for every settlement recorded up to the as-of time, including corrections."
      online={online}
    >
      <Box component="form" noValidate onSubmit={show} aria-label="Report as-of time">
        <TextInput
          id="report-as-of"
          label="As of (optional)"
          value={asOfInput}
          onChange={(value) => {
            setAsOfInput(value);
            setAsOfError(undefined);
          }}
          error={asOfError}
          placeholder="YYYY-MM-DDTHH:MM:SSZ"
          help="ISO 8601 time with offset. Leave empty for the current time."
        />
        <Button type="submit" variant="contained" disabled={loading || !online}>
          Show report
        </Button>
      </Box>
      {failure && !(stale && report && failure.kind === 'offline') ? <FailureNotice failure={failure} /> : null}
      {loading ? <LoadingState label="Loading the report." /> : null}
      {report && !denied ? (
        <>
          {stale ? <StaleNotice reason="refresh_failed" /> : asOfPending ? <StaleNotice reason="as_of_changed" /> : null}
          <ReportSummary report={report} pageNumber={cursors.length + 1} />
          {report.settlement_count === 0 ? (
            <EmptyState message={`No settlements were recorded up to ${report.as_of}.`} />
          ) : (
            <>
              <ReportCurrencyGroups groups={report.currency_groups} />
              <ReportRowsTable report={report} />
              <Stack direction="row" spacing={2} sx={{ mt: 2 }}>
                <Button type="button" variant="outlined" onClick={previousPage} disabled={loading || !online || cursors.length === 0}>
                  Previous page
                </Button>
                <Button type="button" variant="outlined" onClick={nextPage} disabled={loading || !online || !report.next_cursor}>
                  Next page
                </Button>
              </Stack>
            </>
          )}
        </>
      ) : null}
    </AdjustmentsPageShell>
  );
}
