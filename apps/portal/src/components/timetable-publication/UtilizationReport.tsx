/**
 * Utilization report (FR-007, US-89.3). States scope, interval, source versions
 * and completeness exactly as the server reported them. The report is labelled
 * complete ONLY when the server's `completeness.complete` flag is strictly true;
 * any other value (false, missing, malformed) is shown as incomplete.
 */
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Skeleton from "@mui/material/Skeleton";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import {
  classifyTimetableFailure,
  timetableFailureCopy,
  useTimetableUtilization,
  type UtilizationReport as Report,
} from "@/hooks/useTimetablePublication";
import { completenessReason, resourceKindLabel } from "./labels";

export interface UtilizationReportProps {
  periodId: string;
  /** Pre-filled school-local interval, e.g. the period's dates. */
  defaultFrom?: string;
  defaultTo?: string;
  onReport?: (report: Report) => void;
}

/** True only for the server's explicit `true`; never inferred from an empty reason list. */
export function isReportComplete(report: Report | null | undefined): boolean {
  return report?.completeness?.complete === true;
}

function hours(minutes: number): string {
  return `${(minutes / 60).toFixed(1)} h`;
}

export function CompletenessBanner({ report }: { report: Report }) {
  if (isReportComplete(report)) {
    return (
      <Alert severity="success" role="status">
        <AlertTitle>Complete</AlertTitle>
        No source version is omitted or stale for this scope and interval.
      </Alert>
    );
  }
  const reasons = Array.isArray(report.completeness?.reasons) ? report.completeness.reasons : [];
  return (
    <Alert severity="warning" role="status">
      <AlertTitle>Incomplete - not a complete report</AlertTitle>
      {reasons.length > 0
        ? reasons.map((r) => <div key={r}>{completenessReason(r)}</div>)
        : "The server did not confirm that every source version is current."}
    </Alert>
  );
}

function ReportBody({ report }: { report: Report }) {
  const src = report.source_versions;
  return (
    <Stack spacing={2}>
      <CompletenessBanner report={report} />
      <Table size="small" aria-label="Report scope and sources">
        <TableBody>
          <TableRow>
            <TableCell component="th" scope="row">Scope</TableCell>
            <TableCell>This school, selected academic period</TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">Interval</TableCell>
            <TableCell>
              {report.interval.from} to {report.interval.to} ({report.interval.timezone})
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">Published version</TableCell>
            <TableCell>
              {src.published_version_no !== null ? `Version ${src.published_version_no}` : "None published"}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">Policy at publication / now</TableCell>
            <TableCell>
              {src.published_policy_version_id ? "Recorded" : "Not recorded"} /{" "}
              {src.current_policy_version_id
                ? src.current_policy_version_id === src.published_policy_version_id
                  ? "Same version"
                  : "Changed since publication"
                : "None configured"}
            </TableCell>
          </TableRow>
          <TableRow>
            <TableCell component="th" scope="row">Publication pointer version</TableCell>
            <TableCell>{src.pointer_version ?? "None"}</TableCell>
          </TableRow>
        </TableBody>
      </Table>
      {report.totals.length > 0 ? (
        <Table size="small" aria-label="Reserved time by resource kind">
          <TableHead>
            <TableRow>
              <TableCell>Resource kind</TableCell>
              <TableCell align="right">Resources</TableCell>
              <TableCell align="right">Reserved time</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {report.totals.map((t) => (
              <TableRow key={t.resource_kind}>
                <TableCell>{resourceKindLabel(t.resource_kind)}</TableCell>
                <TableCell align="right">{t.resources}</TableCell>
                <TableCell align="right">{hours(t.reserved_minutes)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Typography color="text.secondary">No reserved time is reported for this interval.</Typography>
      )}
    </Stack>
  );
}

export function UtilizationReport({ periodId, defaultFrom = "", defaultTo = "", onReport }: UtilizationReportProps) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const ordered = !!from && !!to && from <= to;
  const query = useTimetableUtilization(ordered ? { periodId, from, to } : null);
  const report = query.data;
  useEffect(() => {
    if (report && onReport) onReport(report);
  }, [report, onReport]);

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h3">Utilization</Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
        <TextField label="From (school date)" type="date" value={from} onChange={(e) => setFrom(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} />
        <TextField label="To (school date)" type="date" value={to} onChange={(e) => setTo(e.target.value)}
          error={!!from && !!to && !ordered}
          helperText={!!from && !!to && !ordered ? "The end date must not be before the start date." : undefined}
          slotProps={{ inputLabel: { shrink: true } }} />
      </Stack>
      {!ordered ? (
        <Typography color="text.secondary">Choose an interval to produce the report.</Typography>
      ) : query.isLoading ? (
        <Skeleton variant="rectangular" height={160} aria-label="Loading utilization report" />
      ) : query.isError ? (
        <Alert severity="error" role="alert">
          {timetableFailureCopy(classifyTimetableFailure(query.error))}
        </Alert>
      ) : report ? (
        <ReportBody report={report} />
      ) : null}
    </Stack>
  );
}

export default UtilizationReport;
