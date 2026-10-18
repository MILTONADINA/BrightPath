import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { Assessment } from "@/lib/api/grades";

interface AssessmentActionMenuProps {
  assessment: Assessment;
  canManageAssessments: boolean;
  canVerifyAsHOD: boolean;
  canVerifyAsExam: boolean;
  canRelease: boolean;
  onViewDetails: (id: string) => void;
  onManageWorkflow: (id: string) => void;
  onEdit: (assessment: Assessment) => void;
  onPublish: (id: string) => void;
  onVerifyHOD: (id: string) => void;
  onVerifyExam: (id: string) => void;
  onRelease: (id: string) => void;
  onReject: (id: string) => void;
  onDelete: (id: string) => void;
  gradeEntryDisabledReason?: string | null;
}

export function AssessmentActionMenu({
  assessment,
  canManageAssessments,
  canVerifyAsHOD,
  canVerifyAsExam,
  canRelease,
  onViewDetails,
  onManageWorkflow,
  onEdit,
  onPublish,
  onVerifyHOD,
  onVerifyExam,
  onRelease,
  onReject,
  onDelete,
  gradeEntryDisabledReason,
}: AssessmentActionMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm">
          Actions
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => onViewDetails(assessment.id)}
          disabled={!!gradeEntryDisabledReason}
          title={gradeEntryDisabledReason ?? undefined}
        >
          <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {gradeEntryDisabledReason ? "Grade entry unavailable" : "Enter Grades"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onManageWorkflow(assessment.id)}>
          <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Manage Workflow
        </DropdownMenuItem>
        {canManageAssessments && (
          <>
            <DropdownMenuItem onClick={() => onEdit(assessment)}>
              <EditIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onPublish(assessment.id)}>
              Publish
            </DropdownMenuItem>
          </>
        )}
        {canVerifyAsHOD && assessment.status === "submitted" && (
          <>
            <DropdownMenuItem onClick={() => onVerifyHOD(assessment.id)}>
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Verify (HOD)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReject(assessment.id)}>
              <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Reject
            </DropdownMenuItem>
          </>
        )}
        {canVerifyAsExam && assessment.status === "verified" && (
          <>
            <DropdownMenuItem onClick={() => onVerifyExam(assessment.id)}>
              <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Verify (Exam)
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReject(assessment.id)}>
              <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Reject
            </DropdownMenuItem>
          </>
        )}
        {canRelease && assessment.status === "verified" && (
          <DropdownMenuItem onClick={() => onRelease(assessment.id)}>
            <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Release Grades
          </DropdownMenuItem>
        )}
        {canManageAssessments && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              sx={{ color: 'error.main' }}
              onClick={() => onDelete(assessment.id)}
            >
              <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
