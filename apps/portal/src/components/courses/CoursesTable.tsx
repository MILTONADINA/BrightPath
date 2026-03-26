import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { useNavigate } from "react-router-dom";
import { fetchCoursesWithRelations, deleteCourse } from "@/lib/api/classes";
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
import { Box } from "@mui/material";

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
      if (!profile?.tenant_id) return [];
      return await fetchCoursesWithRelations({ search: searchQuery?.trim() || undefined });
    },
    enabled: !!profile?.tenant_id,
    retry: 1,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteCourse(id);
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
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>Error loading courses: {error instanceof Error ? error.message : 'Unknown error'}</Box>
      </Box>
    );
  }

  if (!courses || courses.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No courses found</Box>
      </Box>
    );
  }

  // Type guard for course data
  if (!Array.isArray(courses)) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>Error loading courses</Box>
      </Box>
    );
  }

  return (
    <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Courses list">
        <TableHeader>
          <TableRow>
            <TableHead>Course Code</TableHead>
            <TableHead>Course Name</TableHead>
            <TableHead>Program</TableHead>
            <TableHead>Department</TableHead>
            <TableHead>Credits</TableHead>
            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {courses.map((course) => (
            <TableRow key={course.id}>
              <TableCell sx={{ fontWeight: 500 }}>{course.code}</TableCell>
              <TableCell>{course.name}</TableCell>
              <TableCell>
                <Badge variant="outline">{course.program?.name}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{course.department?.name}</Badge>
              </TableCell>
              <TableCell>{course.credits || "-"}</TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Button variant="ghost" size="sm" aria-label={`View ${course.name}`} onClick={() => navigate(`/courses/${course.id}`)}>
                    <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Edit ${course.name}`} onClick={() => navigate(`/courses/${course.id}/edit`)}>
                    <EditIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Delete ${course.name}`} onClick={() => deleteMutation.mutate(course.id)}>
                    <DeleteIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                </Box>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      </Box>
    </Box>
  );
}
