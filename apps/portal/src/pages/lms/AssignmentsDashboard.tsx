/**
 * Assignments Dashboard (feature 65): teacher authoring and list.
 *
 * The list no longer infers publication from a mutable `status`/`is_published` flag or
 * shows late/penalty state: publication is a versioned policy record and lateness is a
 * fact, both read through the assignment-model routes. Authoring goes through the
 * AssignmentAuthoringForm (draft -> publish with an immutable policy version).
 * Online-only (LB-18): an explicit offline banner, no local save.
 */
import { useState } from "react";
import { format } from "date-fns";
import AddIcon from "@mui/icons-material/Add";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { useTeacherAssignments } from "@/hooks/useAssignments";
import { useCapabilities } from "@/hooks/useCapabilities";
import { asLmsModelError } from "@/hooks/useLmsAssignmentModel";
import { AssignmentAuthoringForm } from "@/components/lms/assignment-model/AssignmentAuthoringForm";
import {
  LmsDeniedState,
  LmsOnlineOnlyBanner,
  LmsSkeletonRows,
  TOUCH_TARGET_SX,
} from "@/components/lms/assignment-model/LmsModelStates";

// Shapes GET /assignments returns. Only descriptive fields are displayed.
interface AssignmentRow {
  id: string;
  title: string;
  due_date?: string;
  courses?: { course_name?: string } | null;
  classes?: { name?: string } | null;
}

/** The list is bounded to its first 100 rows on screen; the server pages the read. */
const LIST_BOUND = 100;

export default function AssignmentsDashboard() {
  const { data, isLoading, error } = useTeacherAssignments();
  const { canAccessRoute } = useCapabilities();
  const [authoring, setAuthoring] = useState(false);
  // Presentation only: the backend decides every create/publish with its own role and
  // exact-capability checks (deny-by-default); a refusal renders the denied state.
  const canAuthor = canAccessRoute("/teacher/assignments");
  const typedError = asLmsModelError(error);
  const rows = ((data || []) as AssignmentRow[]).slice(0, LIST_BOUND);

  const authorAction = canAuthor && !authoring && (
    <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAuthoring(true)} sx={TOUCH_TARGET_SX}>
      New assignment
    </Button>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader title="Assignments Dashboard" description="Author, publish and review assignments" />
      <LmsOnlineOnlyBanner />

      {authoring && (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <AssignmentAuthoringForm onCancel={() => setAuthoring(false)} />
        </Paper>
      )}

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, display: "flex", flexDirection: "column", gap: 2 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
          <Typography component="h2" variant="h6">
            Assignments
          </Typography>
          {rows.length > 0 && authorAction}
        </Box>

        {isLoading && <LmsSkeletonRows rows={4} label="Loading assignments" />}

        {!isLoading && typedError?.kind === "denied" && <LmsDeniedState />}

        {!isLoading && typedError && typedError.kind !== "denied" && (
          <Alert severity="error" role="alert">
            {typedError.message}
          </Alert>
        )}

        {!isLoading && !typedError && rows.length === 0 && (
          <Box sx={{ textAlign: "center", py: 6, display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
            <Typography color="text.secondary">No assignments yet.</Typography>
            {authorAction}
          </Box>
        )}

        {!isLoading && !typedError && rows.length > 0 && (
          <Table aria-label="Assignments">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Title</TableCell>
                <TableCell scope="col">Course</TableCell>
                <TableCell scope="col">Class</TableCell>
                <TableCell scope="col">Due</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{a.title}</TableCell>
                  <TableCell>{a.courses?.course_name || "-"}</TableCell>
                  <TableCell>{a.classes?.name || "-"}</TableCell>
                  <TableCell>{a.due_date ? format(new Date(a.due_date), "MMM d, yyyy") : "-"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Box>
  );
}
