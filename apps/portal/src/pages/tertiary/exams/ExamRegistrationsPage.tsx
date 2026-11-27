/**
 * US-87.3: registration queue with state chips and a decision panel. The
 * backend returns at most 100 registrations per request; the queue pages
 * through them 25 at a time and says when the bound was reached.
 */
import { useMemo, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TablePagination from "@mui/material/TablePagination";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import {
  formatSchoolTime,
  useTertiaryExamPeriods,
  useTertiaryExamRegistrations,
} from "@/lib/api/tertiary-exams-core";
import { RegistrationStatusChip } from "./ExamBadges";
import { ExamsNavTabs } from "./ExamsNavTabs";
import { ExamOnlineOnlyNotice, ExamQueryState } from "./ExamStates";
import { RegistrationDecisionPanel, SeparateAuthorityIndicators } from "./RegistrationDecisionPanel";

export const REGISTRATION_PAGE_SIZE = 25;
/** Server bound on GET /university/exams/registrations (take: 100). */
export const REGISTRATION_SERVER_BOUND = 100;

export default function ExamRegistrationsPage() {
  const periods = useTertiaryExamPeriods();
  const [periodId, setPeriodId] = useState("");
  const registrations = useTertiaryExamRegistrations(periodId);
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rows = useMemo(() => registrations.data ?? [], [registrations.data]);
  const visible = rows.slice(page * REGISTRATION_PAGE_SIZE, (page + 1) * REGISTRATION_PAGE_SIZE);
  const selected = rows.find((row) => row.id === selectedId) ?? null;
  const periodName = (id: string | null) => periods.data?.find((p) => p.id === id)?.name ?? "Unknown period";

  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Exam registrations
      </Typography>
      <ExamsNavTabs title="Registrations" />
      <ExamOnlineOnlyNotice />
      <Box sx={{ mb: 2 }}>
        <SeparateAuthorityIndicators />
      </Box>
      <TextField
        select
        label="Exam period"
        value={periodId}
        onChange={(event) => {
          setPeriodId(event.target.value);
          setPage(0);
          setSelectedId(null);
        }}
        sx={{ minWidth: 260, mb: 2 }}
      >
        <MenuItem value="">All periods</MenuItem>
        {(periods.data ?? []).map((period) => (
          <MenuItem key={period.id} value={period.id}>
            {period.name} (version {period.version})
          </MenuItem>
        ))}
      </TextField>
      {rows.length >= REGISTRATION_SERVER_BOUND ? (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Showing the first {REGISTRATION_SERVER_BOUND} registrations only. Choose a period to narrow the list.
        </Alert>
      ) : null}
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", lg: "3fr 2fr" } }}>
        <ExamQueryState
          isLoading={registrations.isLoading}
          error={registrations.error}
          onRetry={() => { void registrations.refetch(); }}
          isEmpty={rows.length === 0}
        >
          <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Exam registration queue">
              <TableHead>
                <TableRow>
                  <TableCell scope="col">Period</TableCell>
                  <TableCell scope="col">Registered</TableCell>
                  <TableCell scope="col">State</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map((row) => (
                  <TableRow
                    key={row.id}
                    hover
                    selected={row.id === selectedId}
                    onClick={() => setSelectedId(row.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(row.id);
                      }
                    }}
                    tabIndex={0}
                    aria-selected={row.id === selectedId}
                    sx={{ cursor: "pointer", height: 48 }}
                  >
                    <TableCell>{periodName(row.exam_period_id)}</TableCell>
                    <TableCell>{formatSchoolTime(row.registered_instant, row.clock_timezone)}</TableCell>
                    <TableCell>
                      <RegistrationStatusChip status={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={rows.length}
              page={page}
              onPageChange={(_, next) => setPage(next)}
              rowsPerPage={REGISTRATION_PAGE_SIZE}
              rowsPerPageOptions={[REGISTRATION_PAGE_SIZE]}
            />
          </TableContainer>
        </ExamQueryState>
        <Box>
          {selected ? (
            <RegistrationDecisionPanel registration={selected} periodId={periodId} />
          ) : (
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="body2" color="text.secondary">
                Choose a registration to review it.
              </Typography>
            </Paper>
          )}
        </Box>
      </Box>
    </Box>
  );
}
