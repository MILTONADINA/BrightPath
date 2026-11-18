import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import { STATUS_CONFIG } from "./GradeWorkflowStatusConfig";
import { toGradeStatus } from "@/pages/grades/assessmentDetailTypes";

interface Assessment {
  workflow_status?: string | null;
  course_id?: string | null;
  // ASSESSMENT_INCLUDE selects courses { id, course_name, course_code }; department_id is
  // read only when a caller supplies it.
  courses?: { id?: string; department_id?: string } | null;
}

interface GradeEntryFormProps {
  assessment: Assessment;
  assessmentId: string;
}

export function GradeEntryForm({
  assessment,
  assessmentId,
}: GradeEntryFormProps) {
  const workflowStatus = toGradeStatus(assessment.workflow_status ?? undefined);
  const statusConfig = STATUS_CONFIG[workflowStatus];
  const StatusIcon = statusConfig.icon;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Workflow Status</CardTitle>
        <CardDescription>Current status of this assessment</CardDescription>
      </CardHeader>
      <CardContent>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
            <StatusIcon sx={{ height: 20, width: 20, color: statusConfig.color }} />
            <div>
              <Box component="p" sx={{ fontWeight: 500 }}>{statusConfig.label}</Box>
              <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
                {statusConfig.description}
              </Box>
            </div>
          </Box>
          {workflowStatus !== "released" && (
            <GradeWorkflowActions
              assessmentId={assessmentId}
              currentStatus={workflowStatus}
              courseId={assessment.course_id || ""}
              departmentId={assessment.courses?.department_id}
            />
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
