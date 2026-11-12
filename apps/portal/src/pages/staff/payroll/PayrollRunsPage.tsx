/**
 * Payroll runs page (feature 29). Portal-only, online-only, behind the
 * deny-by-default payroll gate. Keyset pagination (at most 100 per page).
 * Starting a run is not offered: the frozen cohort must come from approved
 * employment/compensation versions, not from figures typed into the portal.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Typography from '@mui/material/Typography';
import { usePayrollCopy } from './payrollCopy';
import { parsePayrollError } from './payrollErrors';
import { usePayrollRuns } from './payrollHooks';
import { PAYROLL_PAGE_SIZE_DEFAULT } from './payrollApi';
import { PAYROLL_RUN_STATUSES, type PayrollRunStatus } from './payrollTypes';
import { PayrollGate } from './components/PayrollGate';
import { PayrollEmpty, PayrollErrorState, PayrollLoading } from './components/PayrollStates';
import { PayrollRunsTable } from './components/PayrollRunsTable';

function PayrollRunsContent() {
  const t = usePayrollCopy();
  const [status, setStatus] = useState<PayrollRunStatus | ''>('');
  // Cursor stack: index 0 is the first page (null cursor).
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const cursor = cursors[cursors.length - 1];
  const query = usePayrollRuns({ cursor, limit: PAYROLL_PAGE_SIZE_DEFAULT });
  // GET /payroll/runs has no status filter, so the filter narrows the loaded page only.
  const items = query.isSuccess ? query.data.items.filter((run) => !status || run.status === status) : [];

  const changeStatus = (next: PayrollRunStatus | '') => setStatus(next);

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <FormControl size="small" sx={{ minInlineSize: 200 }}>
          <InputLabel id="payroll-status-filter">{t('payroll.runs.filterStatus')}</InputLabel>
          <Select
            labelId="payroll-status-filter"
            label={t('payroll.runs.filterStatus')}
            value={status}
            onChange={(e) => changeStatus(e.target.value as PayrollRunStatus | '')}
          >
            <MenuItem value="">{t('payroll.runs.filterAll')}</MenuItem>
            {PAYROLL_RUN_STATUSES.map((s) => (
              <MenuItem key={s} value={s}>{s}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
      <Alert severity="info" sx={{ mb: 2 }}>{t('payroll.runs.freezeUnavailable')}</Alert>
      {query.isLoading ? <PayrollLoading /> : null}
      {query.isError ? (
        <PayrollErrorState
          error={parsePayrollError(query.error, typeof navigator === 'undefined' ? true : navigator.onLine)}
          onRetry={() => void query.refetch()}
        />
      ) : null}
      {query.isSuccess && query.data.items.length === 0 && cursors.length === 1 ? (
        <PayrollEmpty message={t('payroll.runs.empty')} />
      ) : null}
      {query.isSuccess && query.data.items.length > 0 && items.length === 0 ? (
        <PayrollEmpty message={t('payroll.runs.filterNone')} />
      ) : null}
      {items.length > 0 ? <PayrollRunsTable runs={items} /> : null}
      <Box component="nav" aria-label={t('payroll.runs.title')} sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant="outlined"
          disabled={cursors.length <= 1}
          onClick={() => setCursors((c) => c.slice(0, -1))}
        >
          {t('payroll.runs.previous')}
        </Button>
        <Button
          variant="outlined"
          disabled={!query.isSuccess || !query.data.nextCursor}
          onClick={() => {
            const next = query.data?.nextCursor;
            if (next) setCursors((c) => [...c, next]);
          }}
        >
          {t('payroll.runs.next')}
        </Button>
      </Box>
    </Box>
  );
}

export function PayrollRunsPage() {
  const t = usePayrollCopy();
  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>{t('payroll.runs.title')}</Typography>
      <Paper variant="outlined" sx={{ p: 2 }}>
        <PayrollGate>
          <PayrollRunsContent />
        </PayrollGate>
      </Paper>
    </Box>
  );
}

export default PayrollRunsPage;
