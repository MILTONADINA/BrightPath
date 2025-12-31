import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { supabase } from "@/integrations/supabase/client";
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
import { toast } from "sonner";
import { format } from "date-fns";

interface AssessmentsTableProps {
  searchQuery: string;
}

export function AssessmentsTable({
  searchQuery,
}: AssessmentsTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: assessments, isLoading } = useQuery({
    queryKey: ["assessments", searchQuery],
    queryFn: async () => {
      let query = supabase
        .from("assessments")
        .select(
          `
          *,
          class_sections (name),
          courses (name, code),
          academic_terms (name)
        `
        )
        .order("created_at", { ascending: false });

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import(
          "@/lib/input-sanitization"
        );
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(
          `name.ilike.%${sanitizedQuery}%,assessment_type.ilike.%${sanitizedQuery}%`
        );
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("assessments")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast({ title: "Assessment deleted successfully" });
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
    return <div className="text-center py-8">Loading assessments...</div>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Class</TableHead>
          <TableHead>Course</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Total Marks</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {assessments?.map((assessment) => (
          <TableRow key={assessment.id}>
            <TableCell className="font-medium">{assessment.name}</TableCell>
            <TableCell className="capitalize">
              {assessment.assessment_type}
            </TableCell>
            <TableCell>
              {/* @ts-expect-error: Joined relation might return single object or array depending on query builder, standardizing on object access */}
              {assessment.class_sections?.name}
            </TableCell>
            <TableCell>
              {assessment.courses?.code} - {assessment.courses?.name}
            </TableCell>
            <TableCell>
              {assessment.date ? format(new Date(assessment.date), "PP") : "-"}
            </TableCell>
            <TableCell>
              {getStatusBadge(
                assessment.workflow_status || ASSESSMENT_STATUS.DRAFT
              )}
            </TableCell>
            <TableCell>{assessment.total_marks}</TableCell>
            <TableCell className="text-right">
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`View ${assessment.name}`}
                  onClick={() => navigate(`/grades/assessment/${assessment.id}`)}
                >
                  <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit ${assessment.name}`}
                  onClick={() => navigate(`/assessments/${assessment.id}/edit`)}
                >
                  <EditIcon className="h-4 w-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteMutation.mutate(assessment.id)}
                  aria-label="Delete assessment"
                >
                  <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
        {assessments?.length === 0 && (
          <TableRow>
            <TableCell
              colSpan={8}
              className="text-center py-8 text-muted-foreground"
            >
              No assessments found
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
}
