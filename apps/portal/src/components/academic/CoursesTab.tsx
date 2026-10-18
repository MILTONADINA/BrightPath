import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCoursePage, useCreateCourse, useUpdateCourse, useDeleteCourse, usePrograms } from "@/hooks/useAcademicData";
import { CourseWithRelations, CourseFormData, CoursePayload } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { CoursePageControls } from "@/components/courses/CoursePageControls";
export function CoursesTab() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { data: coursePage, isLoading, error: coursesError, refetch: refetchCourses } = useCoursePage({ page, limit: 25, search: search || undefined });
  const courses = coursePage?.data;
  const { data: programs, error: programsError, refetch: refetchPrograms } = usePrograms();
  const createMutation = useCreateCourse();
  const updateMutation = useUpdateCourse();
  const deleteMutation = useDeleteCourse();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseWithRelations | null>(null);
  const EMPTY_FORM: CourseFormData = { program_id: "", code: "", name: "", credits: 4, level: 1 };
  const [formData, setFormData] = useState<CourseFormData>(EMPTY_FORM);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingCourse(null);
    setFormData(EMPTY_FORM);
    setIsDialogOpen(true);
  };

  const handleEdit = (course: CourseWithRelations) => {
    setEditingCourse(course);
    const program = course.programs as { id?: string } | undefined;
    setFormData({
      program_id: program?.id ?? "",
      code: course.course_code,
      name: course.course_name,
      credits: course.credit_hours ?? 4,
      level: course.level ?? 1,
    });
    setIsDialogOpen(true);
  };

  const buildPayload = (): CoursePayload => ({
    course_code: formData.code,
    course_name: formData.name,
    credit_hours: Number.isFinite(formData.credits) ? formData.credits : 0,
    level: Number.isFinite(formData.level) ? formData.level : 1,
    program_id: formData.program_id || undefined,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await (editingCourse
        ? updateMutation.mutateAsync({ id: editingCourse.id, data: buildPayload() })
        : createMutation.mutateAsync(buildPayload()));
      setIsDialogOpen(false);
    } catch { /* useCreateCourse / useUpdateCourse onError already toasts the failure; keep the dialog open */ }
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  const readError = coursesError ?? programsError;
  if (readError || programs === undefined) {
    return (
      <ErrorState
        error={readError}
        title="Courses unavailable"
        message={readError ? undefined : "School scope is unavailable, so courses cannot be loaded."}
        retry={() => void Promise.all([refetchCourses(), refetchPrograms()])}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Courses / Subjects</CardTitle>
            <Button onClick={handleCreate} disabled={!programs || programs.length === 0} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Add Course
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          <CoursePageControls search={search} page={page} total={coursePage?.meta.total ?? 0} hasMore={coursePage?.meta.hasMore ?? false} onSearchChange={(value) => { setSearch(value); setPage(1); }} onPageChange={setPage} />
          {!programs || programs.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <MenuBookIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Programs</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>Please create a program first before adding courses</Box>
            </Box>
          ) : !courses || courses.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <MenuBookIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Courses</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>Create your first course (e.g., Mathematics, English, Biology)</Box>
              <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Add Course
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course: CourseWithRelations) => (
                  <TableRow key={course.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{course.course_code}</TableCell>
                    <TableCell>{course.course_name}</TableCell>
                    <TableCell>{(course.programs as { name?: string } | undefined)?.name || "N/A"}</TableCell>
                    <TableCell>{course.level ?? "N/A"}</TableCell>
                    <TableCell>{course.credit_hours ?? "N/A"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(course)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Edit ${course.course_name}`}
                        >
                          <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => { void handleDelete(course.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Delete ${course.course_name}`}
                        >
                          <DeleteIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCourse ? "Edit Course" : "Add Course"}
            </DialogTitle>
            <DialogDescription>
              {editingCourse
                ? "Update the course details"
                : "Create a new course/subject for a program"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="program_id">Program *</Label>
                <Select
                  value={formData.program_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, program_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select program" />
                  </SelectTrigger>
                  <SelectContent>
                    {programs?.map((program) => (
                      <SelectItem key={program.id} value={program.id}>
                        {program.name} ({program.level})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="code">Course Code *</Label>
                <Input
                  id="code"
                  placeholder="e.g., MAT101, ENG201"
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({ ...formData, code: e.target.value.toUpperCase() })
                  }
                  required
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="name">Course Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Mathematics, English Language, Biology"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
                  <Label htmlFor="credits">Credits / Hours</Label>
                  <Input id="credits" type="number" min="0" max="20"
                    value={Number.isFinite(formData.credits) ? formData.credits : ""}
                    onChange={(e) => { const n = parseInt(e.target.value, 10); setFormData({ ...formData, credits: Number.isNaN(n) ? 0 : n }); }}
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, flex: 1 }}>
                  <Label htmlFor="level">Level *</Label>
                  <Input id="level" type="number" min="1" max="10" required
                    value={Number.isFinite(formData.level) ? formData.level : ""}
                    onChange={(e) => { const n = parseInt(e.target.value, 10); setFormData({ ...formData, level: Number.isNaN(n) ? 1 : n }); }}
                  />
                </Box>
              </Box>
            </Box>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingCourse ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Course"
        description="Are you sure you want to delete this course? This will affect assessments and timetables. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
        errorReported
      />
    </>
  );
}
