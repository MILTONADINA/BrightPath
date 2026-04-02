import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SendIcon from "@mui/icons-material/SendOutlined";
import VerifiedUserIcon from "@mui/icons-material/VerifiedUser";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GradeWorkflowActions } from "@/components/grades/GradeWorkflowActions";
import type { GradeStatus } from "@/types/common";

interface Assessment {
  workflow_status: string;
  course_id?: string | null;
  courses?: { department_id?: string };
}

interface GradeEntryFormProps {
  assessment: Assessment;
  assessmentId: string;
}

export function GradeEntryForm({
  assessment,
  assessmentId,
}: GradeEntryFormProps) {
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
            {assessment.workflow_status === "draft" && (
              <>
                <AccessTimeIcon
                  sx={{ height: 20, width: 20, color: "text.secondary" }}
                />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    Draft
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    Grades being entered
                  </Box>
                </div>
              </>
            )}
            {assessment.workflow_status === "submitted" && (
              <>
                <SendIcon
                  sx={{ height: 20, width: 20, color: "primary.main" }}
                />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    Submitted
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    Awaiting HOD verification
                  </Box>
                </div>
              </>
            )}
            {assessment.workflow_status === "hod_verified" && (
              <>
                <CheckCircleIcon
                  sx={{ height: 20, width: 20, color: "secondary.main" }}
                />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    HOD Verified
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    Awaiting Exam Officer verification
                  </Box>
                </div>
              </>
            )}
            {assessment.workflow_status === "exam_verified" && (
              <>
                <VerifiedUserIcon
                  sx={{ height: 20, width: 20, color: "warning.main" }}
                />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    Exam Verified
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    Awaiting Principal release
                  </Box>
                </div>
              </>
            )}
            {assessment.workflow_status === "released" && (
              <>
                <CheckCircleIcon
                  sx={{ height: 20, width: 20, color: "success.main" }}
                />
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>
                    Released
                  </Box>
                  <Box
                    component="p"
                    sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                  >
                    Visible to students and parents
                  </Box>
                </div>
              </>
            )}
          </Box>
          {assessment.workflow_status !== "released" && (
            <GradeWorkflowActions
              assessmentId={assessmentId}
              currentStatus={assessment.workflow_status as GradeStatus}
              courseId={assessment.course_id || ""}
              departmentId={assessment.courses?.department_id}
            />
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
