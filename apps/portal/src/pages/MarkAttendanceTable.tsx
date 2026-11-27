/**
 * Attendance register table (feature 40 FR-004, FR-015, FR-017).
 *
 * One layout for every width (360 / 768 / 1280 px, 200 percent text): the
 * shared ResponsiveDataTable keeps the learner name in a sticky identifier
 * column, scrolls sideways only inside a labelled, focusable region and
 * never hides a column. Marks are always-visible 48 px toggles (no
 * hover-only select menu). Rows are keyed by learner id, so focus stays on
 * the control a teacher is using while the draft re-renders; registers over
 * 100 learners are paged with visible controls, never silently cut, and
 * focus moves to the register region after a page change.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState } from "react";
import { ResponsiveDataTable, type UxTableColumn } from "@/components/ux";
import type { AttendanceDraft, AttendanceDraftStatus } from "./attendance-marking-guard";
import { AttendanceStatusToggle } from "./attendance/AttendanceStatusToggle";
import { AttendanceCountTiles, AttendanceStatusChip } from "./attendance/attendance-status-ux";
import { registerPage } from "./attendance/register-paging";

export interface Enrollment {
  student_id: string;
  students?: {
    admission_number?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
  class_sections?: { name?: string | null } | null;
}

interface AttendanceTableProps {
  enrollments: Enrollment[];
  attendance: AttendanceDraft;
  onStatusChange: (studentId: string, status: AttendanceDraftStatus) => void;
  onRemarksChange: (studentId: string, remarks: string) => void;
  /** FR-002: only the policy's enabled statuses are offered; "Not marked" is always the revert. */
  enabledStatuses?: readonly AttendanceDraftStatus[];
  /** True while a save is unconfirmed: the register is read-only, not hidden. */
  disabled?: boolean;
}

export function learnerName(enrollment: Enrollment): string {
  return enrollment.students?.profiles?.full_name?.trim() || "Name not recorded";
}

export function AttendanceTable({ enrollments, attendance, onStatusChange, onRemarksChange, enabledStatuses, disabled = false }: AttendanceTableProps) {
  const [requestedPage, setRequestedPage] = useState(0);
  const regionRef = useRef<HTMLDivElement | null>(null);
  const pageChanged = useRef(false);
  const view = registerPage(enrollments, requestedPage);

  useEffect(() => {
    if (!pageChanged.current) return;
    pageChanged.current = false;
    regionRef.current?.querySelector<HTMLElement>("[data-ux-table-scroll]")?.focus();
  }, [view.page]);

  const goTo = (page: number) => {
    pageChanged.current = true;
    setRequestedPage(page);
  };

  const entry = (studentId: string) => attendance[studentId] ?? { status: "unmarked" as const, remarks: "" };

  const columns: ReadonlyArray<UxTableColumn<Enrollment>> = [
    {
      key: "admission",
      label: "Admission No.",
      render: (e) => (
        <Box component="span" dir="ltr" sx={{ fontFamily: "monospace" }}>
          {e.students?.admission_number || "—"}
        </Box>
      ),
    },
    {
      key: "current",
      label: "Current mark",
      render: (e) => <AttendanceStatusChip status={entry(e.student_id).status} />,
    },
    {
      key: "status",
      label: "Mark",
      render: (e) => (
        <AttendanceStatusToggle
          learnerName={learnerName(e)}
          value={entry(e.student_id).status}
          disabled={disabled}
          enabledStatuses={enabledStatuses}
          onChange={(status) => onStatusChange(e.student_id, status)}
        />
      ),
    },
    {
      key: "remarks",
      label: "Remarks",
      render: (e) => (
        <TextField
          size="medium"
          value={entry(e.student_id).remarks}
          disabled={disabled}
          placeholder="Optional"
          onChange={(ev) => onRemarksChange(e.student_id, ev.target.value)}
          slotProps={{ htmlInput: { "aria-label": `Remarks: ${learnerName(e)}`, autoComplete: "off" } }}
          sx={{ minWidth: 160, "& .MuiInputBase-root": { minHeight: 48 } }}
        />
      ),
    },
  ];

  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }} ref={regionRef}>
      <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
        Student Attendance
      </Typography>
      <ResponsiveDataTable<Enrollment>
        caption={`Register: ${view.total} learners`}
        rows={view.rows}
        getRowId={(e) => e.student_id}
        getRowName={learnerName}
        identifierLabel="Learner"
        columns={columns}
        emptyMessage="No learners are enrolled in this class. Check the class roster."
        firstRowIndex={view.firstRowIndex}
        totalRows={view.total}
      />
      {view.pageCount > 1 ? (
        <Box component="nav" aria-label="Register pages" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, mt: 2 }}>
          <Button variant="outlined" disabled={view.page === 0} onClick={() => goTo(view.page - 1)} sx={{ minHeight: 48, minWidth: 48 }}>
            Previous learners
          </Button>
          <Typography component="span" aria-live="polite">
            {`Learners ${view.firstRowIndex}–${view.firstRowIndex + view.rows.length - 1} of ${view.total}`}
          </Typography>
          <Button variant="outlined" disabled={view.page >= view.pageCount - 1} onClick={() => goTo(view.page + 1)} sx={{ minHeight: 48, minWidth: 48 }}>
            Next learners
          </Button>
        </Box>
      ) : null}
    </Paper>
  );
}

interface AttendanceStatsProps {
  enrollmentCount: number;
  stats: { present: number; absent: number; late: number; excused: number };
}

export function AttendanceStatsCards({ enrollmentCount, stats }: AttendanceStatsProps) {
  return (
    <AttendanceCountTiles
      label="Register summary"
      tiles={[
        { key: "total", label: "Total Students", value: enrollmentCount },
        { key: "present", label: "Present", value: stats.present, status: "present" },
        { key: "absent", label: "Absent", value: stats.absent, status: "absent" },
        { key: "late", label: "Late", value: stats.late, status: "late" },
        { key: "excused", label: "Excused", value: stats.excused, status: "excused" },
      ]}
    />
  );
}
