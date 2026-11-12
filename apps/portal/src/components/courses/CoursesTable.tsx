import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { fetchCoursePageWithRelations, deleteCourse, updateCourse } from "@/lib/api/classes";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Box } from "@mui/material";
import { CoursePageControls } from "./CoursePageControls";

interface CourseRow {
  id: string;
  code?: string;
  name?: string;
  credits?: number | null;
  program?: { id?: string; name?: string };
}

/** Narrow an untyped course row to the fields this table renders and edits. */
function toCourseRow(row: Record<string, unknown>): CourseRow {
  const str = (value: unknown) => (typeof value === "string" ? value : undefined);
  const program =
    row.program && typeof row.program === "object"
      ? (row.program as Record<string, unknown>)
      : undefined;
  return {
    id: str(row.id) ?? "",
    code: str(row.code),
    name: str(row.name),
    credits: typeof row.credits === "number" ? row.credits : null,
    program: program ? { id: str(program.id), name: str(program.name) } : undefined,
  };
}

interface CoursesTableProps {
  searchQuery: string;
}

export function CoursesTable({ searchQuery }: CoursesTableProps) {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const [viewCourse, setViewCourse] = useState<CourseRow | null>(null);
  const [editCourse, setEditCourse] = useState<CourseRow | null>(null);
  const [editForm, setEditForm] = useState<{ code: string; name: string; credits: string }>({ code: "", name: "", credits: "" });
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [searchQuery]);

  const { data: coursePage, isLoading, error } = useQuery({
    queryKey: ["course-page", profile?.tenant_id, searchQuery.trim(), page],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      return fetchCoursePageWithRelations({
        search: searchQuery.trim() || undefined, page, limit: 25,
      });
    },
    enabled: !!profile?.tenant_id,
    retry: 1,
  });

  const courses = (coursePage?.data ?? []).map(toCourseRow);

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await deleteCourse(id);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete course");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (input: { id: string; code: string; name: string; credits: number | null }) => {
      await updateCourse(input.id, { code: input.code, name: input.name, credits: input.credits });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["courses"] });
      toast.success("Course updated successfully");
      setEditCourse(null);
    },
    onError: () => {
      toast.error("Failed to update course");
    },
  });

  const openEdit = (course: CourseRow) => {
    setEditForm({
      code: course.code ?? "",
      name: course.name ?? "",
      credits: course.credits != null ? String(course.credits) : "",
    });
    setEditCourse(course);
  };

  const handleSaveEdit = () => {
    if (!editCourse || !editForm.code || !editForm.name) return;
    updateMutation.mutate({
      id: editCourse.id,
      code: editForm.code,
      name: editForm.name,
      credits: editForm.credits === "" ? null : Number(editForm.credits),
    });
  };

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
    <>
    <Box sx={{ borderRadius: 1, border: 1, borderColor: 'divider', overflow: 'hidden' }}>
      <Box sx={{ overflowX: 'auto' }}>
        <Table role="table" aria-label="Courses list">
        <TableHeader>
          <TableRow>
            <TableHead>Course Code</TableHead>
            <TableHead>Course Name</TableHead>
            <TableHead>Program</TableHead>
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
              <TableCell>{course.credits || "-"}</TableCell>
              <TableCell sx={{ textAlign: 'right' }}>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                  <Button variant="ghost" size="sm" aria-label={`View ${course.name}`} onClick={() => setViewCourse(course)}>
                    <VisibilityIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="sm" aria-label={`Edit ${course.name}`} onClick={() => openEdit(course)}>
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
    <CoursePageControls
      page={page} total={coursePage?.meta.total ?? 0}
      hasMore={coursePage?.meta.hasMore ?? false} onPageChange={setPage}
    />

    {/* View Course Dialog */}
    <Dialog open={!!viewCourse} onOpenChange={(open) => { if (!open) setViewCourse(null); }}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>{viewCourse?.name || "Course"}</DialogTitle>
          <DialogDescription>Course details</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 1.5, py: 1 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Code</Box><Box component="span" sx={{ fontWeight: 500 }}>{viewCourse?.code || "-"}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Name</Box><Box component="span" sx={{ fontWeight: 500 }}>{viewCourse?.name || "-"}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Program</Box><Box component="span" sx={{ fontWeight: 500 }}>{viewCourse?.program?.name || "-"}</Box></Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Box component="span" sx={{ color: 'text.secondary' }}>Credits</Box><Box component="span" sx={{ fontWeight: 500 }}>{viewCourse?.credits ?? "-"}</Box></Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => setViewCourse(null)}>Close</Button>
          <Button onClick={() => { if (viewCourse) { openEdit(viewCourse); setViewCourse(null); } }}>Edit</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    {/* Edit Course Dialog */}
    <Dialog open={!!editCourse} onOpenChange={(open) => { if (!open) setEditCourse(null); }}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Edit Course</DialogTitle>
          <DialogDescription>Update the course details</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 1 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="edit-course-code">Course Code *</Label>
            <Input id="edit-course-code" value={editForm.code} onChange={(e) => setEditForm({ ...editForm, code: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="edit-course-name">Course Name *</Label>
            <Input id="edit-course-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="edit-course-credits">Credits</Label>
            <Input id="edit-course-credits" type="number" value={editForm.credits} onChange={(e) => setEditForm({ ...editForm, credits: e.target.value })} />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditCourse(null)}>Cancel</Button>
          <Button onClick={handleSaveEdit} disabled={updateMutation.isPending || !editForm.code || !editForm.name}>
            {updateMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
