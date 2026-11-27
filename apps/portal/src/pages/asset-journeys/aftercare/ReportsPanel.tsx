/**
 * Feature 58 US-58.5 reports panel: as-of register and per-currency
 * valuation for one school. The completeness banner names the rows with
 * missing source values and the source version; disposed and missing assets
 * stay in the cohort with state chips; currencies are never summed; a
 * missing valuation policy is shown as POLICY_MISSING. The custody report
 * shows holder references only; the stock report is not available in this
 * release (Feature 59 ledger absent). Online only.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import {
  AFTERCARE_CURRENCY_PATTERN,
  asOfInstant,
  fetchRegister,
  fetchValuation,
  type ReportQuery,
} from '@/lib/api/asset-journeys-aftercare';
import { classifyAftercareError } from './aftercare-errors';
import {
  DeniedState,
  ErrorWithRetry,
  OnlineOnlyBanner,
  PanelEmpty,
  PanelSkeleton,
} from './AftercareStates';
import { isDenial } from './AftercareStates.helpers';
import { CustodyReportTable, StockReportUnavailable } from './CustodyReportTable';
import { RegisterTable } from './RegisterTable';
import { ReportFilters, type ReportFilterValues } from './ReportFilters';
import { ValuationPartitions } from './ValuationPartitions';
import { useAftercareScope, type AftercareScopeProps } from './useAftercareScope';

const PAGE_SIZE = 50;

export default function ReportsPanel(props: AftercareScopeProps) {
  const { organizationId } = useAftercareScope(props);
  const [filters, setFilters] = useState<ReportFilterValues>({
    asOfDate: '',
    categoryId: '',
    organizationId: organizationId ?? '',
    currency: '',
  });
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1];
  const schoolId = filters.organizationId || organizationId || '';

  const query: ReportQuery = useMemo(
    () => ({
      organizationId: schoolId,
      limit: PAGE_SIZE,
      asOf: asOfInstant(filters.asOfDate),
      categoryId: filters.categoryId || null,
      currency: AFTERCARE_CURRENCY_PATTERN.test(filters.currency) ? filters.currency : null,
    }),
    [schoolId, filters.asOfDate, filters.categoryId, filters.currency],
  );

  const register = useQuery({
    queryKey: ['asset-journeys', 'register', query.organizationId, query.asOf, query.categoryId, cursor],
    queryFn: () => fetchRegister({ ...query, cursor }),
    enabled: !!schoolId,
    retry: false,
  });
  const valuation = useQuery({
    queryKey: ['asset-journeys', 'valuation', query],
    queryFn: () => fetchValuation(query),
    enabled: !!schoolId,
    retry: false,
  });

  if (!schoolId) {
    return <PanelEmpty title="No school selected" body="Choose a school to run asset reports." />;
  }
  // A denied register means the caller may not see this school's cohort.
  if (register.isError && isDenial(register.error)) {
    return <DeniedState error={classifyAftercareError(register.error)} />;
  }

  const schools = organizationId ? [{ id: organizationId, label: 'Current school' }] : [];
  const rows = register.data?.data ?? [];
  const incomplete = rows.filter((r) => r.missing.length > 0);

  return (
    <Box component="section" aria-labelledby="asj-reports-title" sx={{ display: 'grid', gap: 2 }}>
      <Typography id="asj-reports-title" variant="h5" component="h2">
        Asset reports
      </Typography>
      <OnlineOnlyBanner online={props.online} />
      <ReportFilters
        value={{ ...filters, organizationId: schoolId }}
        schools={schools}
        onChange={(next) => {
          setFilters(next);
          setCursors([null]);
        }}
      />

      <Paper variant="outlined" sx={{ p: 2, display: 'grid', gap: 1 }}>
        <Typography variant="h6" component="h3">
          As-of register
        </Typography>
        {register.isLoading ? (
          <PanelSkeleton label="Loading asset register" />
        ) : register.isError ? (
          <ErrorWithRetry error={register.error} onRetry={() => void register.refetch()} />
        ) : register.data ? (
          <>
            <Alert
              severity={register.data.completeness.rowsWithMissingFields > 0 ? 'warning' : 'info'}
              role="status"
              aria-label="Register completeness"
            >
              <AlertTitle>Completeness</AlertTitle>
              Cohort of {register.data.cohort.total} asset{register.data.cohort.total === 1 ? '' : 's'} as of{' '}
              {new Date(register.data.cohort.asOf).toISOString()} (disposed and missing assets included). Source
              version: {register.data.completeness.sourceVersion}.{' '}
              {register.data.completeness.rowsWithMissingFields} row
              {register.data.completeness.rowsWithMissingFields === 1 ? '' : 's'} on this page have missing
              source values.
              {incomplete.length > 0 ? (
                <Box component="ul" sx={{ m: 0, pl: 2 }} aria-label="Rows with missing source values">
                  {incomplete.map((r) => (
                    <li key={r.id}>
                      {r.assetCode}: {r.missing.join(', ')}
                    </li>
                  ))}
                </Box>
              ) : null}
            </Alert>
            {rows.length === 0 ? (
              <PanelEmpty title="No assets in this cohort" body="No asset was acquired on or before this date." />
            ) : (
              <RegisterTable rows={rows} />
            )}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))} sx={{ minHeight: 44 }}>
                Previous page
              </Button>
              <Button
                disabled={!register.data.meta.hasMore || !register.data.meta.nextCursor}
                onClick={() => setCursors((c) => [...c, register.data!.meta.nextCursor])}
                sx={{ minHeight: 44 }}
              >
                Next page
              </Button>
            </Box>
          </>
        ) : null}
      </Paper>

      <CustodyReportTable query={query} />

      <Paper variant="outlined" sx={{ p: 2 }}>
        {valuation.isLoading ? (
          <PanelSkeleton label="Loading valuation" />
        ) : valuation.isError ? (
          <ErrorWithRetry error={valuation.error} onRetry={() => void valuation.refetch()} />
        ) : valuation.data ? (
          <ValuationPartitions report={valuation.data} />
        ) : null}
      </Paper>

      <StockReportUnavailable />
    </Box>
  );
}
