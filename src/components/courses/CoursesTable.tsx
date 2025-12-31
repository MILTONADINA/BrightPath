import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface CoursesTableProps {
  searchQuery: string;
}

export function CoursesTable({ searchQuery }: CoursesTableProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  
  const { data: courses, isLoading, error } = useQuery({
    queryKey: ["courses", searchQuery, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return [];
      }
      
      let query = supabase
        .from("courses")
        .select(`
          *,
          program:programs(name),
          department:departments(name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("name");

      if (searchQuery && searchQuery.trim()) {
        // Sanitize search query to prevent SQL injection
        const { sanitizeSearchQuery } = await import("@/lib/input-sanitization");
        const sanitizedQuery = sanitizeSearchQuery(searchQuery.trim());
        query = query.or(`name.ilike.%${sanitizedQuery}%,code.ilike.%${sanitizedQuery}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
    retry: 1,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("No tenant context available");
      }
      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete course");
    },
  });

  if (isLoading) {
    return <LoadingSpinner />;
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Error loading courses: {error instanceof Error ? error.message : 'Unknown error'}</p>
      </div>
    );
  }

  if (!courses || courses.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No courses found</p>
      </div>
    );
  }

  // Type guard for course data
  if (!Array.isArray(courses)) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Error loading courses</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border overflow-hidden">
      <div className="overflow-x-auto">
        <Table role="table" aria-label="Courses list">
        <TableHeader>
          <TableRow>
            <TableHead>Course Code</TableHead>
            <TableHead>Course Name</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Credits</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courses.map((course) => (
            <TableRow key={course.id}>
              <TableCell className="font-medium">{course.code}</TableCell>
              <TableCell>{course.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{course.program?.name}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{course.department?.name}</Badge>
              </TableCell>
              <TableCell>{course.credits || "-"}</TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" aria-label={`View ${course.name}`} onClick={() => navigate(`/courses/${course.id}`)}>
                    <VisibilityIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Edit ${course.name}`} onClick={() => navigate(`/courses/${course.id}/edit`)}>
                    <EditIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Delete ${course.name}`} onClick={() => deleteMutation.mutate(course.id)}>
                    <DeleteIcon className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </div>
    </div>
  );
}
