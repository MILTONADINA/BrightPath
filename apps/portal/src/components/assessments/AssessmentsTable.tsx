import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { fetchAssessmentsWithRelations, deleteAssessment } from "@/lib/api/grades";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { ASSESSMENT_STATUS } from "@/lib/constants/grades";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/useToast";
import { formatDbDate } from "@/lib/db-calendar-date";
import { ErrorState } from "@/components/shared/ErrorState";

interface AssessmentsTableProps {
  searchQuery: string;
}

export function AssessmentsTable({
  searchQuery,
}: AssessmentsTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: assessments, isLoading, error, refetch } = useQuery({
    queryKey: ["assessments", searchQuery],
    queryFn: async () => {
      return fetchAssessmentsWithRelations(searchQuery?.trim() || undefined);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteAssessment(id);
    },
    onSuccess: () => {
      toast({ title: "Assessment deleted successfully" });
      return queryClient.invalidateQueries({ queryKey: ["assessments"] });
    },
    onError: () => {
      toast({
        title: "Error deleting assessment",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      "default" | "secondary" | "destructive" | "outline"
    > = {
      [ASSESSMENT_STATUS.DRAFT]: "secondary",
      hod_review: "outline",
      exam_review: "outline",
      [ASSESSMENT_STATUS.PUBLISHED]: "default",
    };
    return (
      <Badge variant={variants[status] || "default"}>
        {status.replace("_", " ")}
      </Badge>
    );
  };

  if (isLoading) {
    return <Box sx={{ textAlign: 'center', py: 4 }}>Loading assessments...</Box>;
  }
  if (error) {
    return <ErrorState error={error} title="Assessments unavailable" retry={() => void refetch()} />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Class</TableHead>
          <TableHead>Course / Subject</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Total Marks</TableHead>
          <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {assessments?.map((assessment) => (
          <TableRow key={assessment.id}>
            <TableCell sx={{ fontWeight: 500 }}>{assessment.name}</TableCell>
            <TableCell sx={{ textTransform: 'capitalize' }}>
              {assessment.type}
            </TableCell>
            <TableCell>
              {assessment.classes?.name ?? "—"}
            </TableCell>
            <TableCell>
              {assessment.courses
                ? `${assessment.courses.course_code} - ${assessment.courses.course_name}`
                : assessment.subjects?.name ?? "—"}
            </TableCell>
            <TableCell>
              {assessment.date || assessment.due_date
                ? formatDbDate(assessment.date ?? assessment.due_date!, "PP")
                : "—"}
            </TableCell>
            <TableCell>
              {getStatusBadge(
                assessment.workflow_status || ASSESSMENT_STATUS.DRAFT
              )}
            </TableCell>
            <TableCell>{assessment.max_marks}</TableCell>
            <TableCell sx={{ textAlign: 'right' }}>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`View ${assessment.name}`}
                  onClick={() => { void navigate(`/grades/assessment/${assessment.id}`); /* navigate result is handled by the router */ }}
                >
                  <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit ${assessment.name}`}
                  onClick={() => { void navigate(`/grades/assessment/${assessment.id}`); /* navigate result is handled by the router */ }}
                >
                  <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate(assessment.id)}
                  aria-label="Delete assessment"
                >
                  <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                </Button>
              </Box>
            </TableCell>
          </TableRow>
        ))}
        {assessments?.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={8}
              sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}
            >
              No assessments found
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
