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
import {
  useCourses,
  useCreateCourse,
  useUpdateCourse,
  useDeleteCourse,
} from "@/hooks/useAcademicData";
import { usePrograms } from "@/hooks/useAcademicData";
import { CourseWithRelations, CourseFormData } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function CoursesTab() {
  const { data: courses, isLoading } = useCourses();
  const { data: programs } = usePrograms();
  const createMutation = useCreateCourse();
  const updateMutation = useUpdateCourse();
  const deleteMutation = useDeleteCourse();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseWithRelations | null>(null);
  const [formData, setFormData] = useState<CourseFormData>({
    program_id: "",
    code: "",
    name: "",
    credits: 4,
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingCourse(null);
    setFormData({
      program_id: "",
      code: "",
      name: "",
      credits: 4,
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (course: CourseWithRelations) => {
    setEditingCourse(course);
    setFormData({
      program_id: course.program_id,
      code: course.code,
      name: course.name,
      credits: course.credits || 4,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingCourse) {
      await updateMutation.mutateAsync({
        id: editingCourse.id,
        data: formData,
      });
    } else {
      await createMutation.mutateAsync(formData);
    }

    setIsDialogOpen(false);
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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-2">
            <div>
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Courses / Subjects</CardTitle>
            </div>
            <Button onClick={handleCreate} disabled={!programs || programs.length === 0} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
              <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Course
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!programs || programs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <MenuBookIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Programs</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Please create a program first before adding courses
              </p>
            </div>
          ) : !courses || courses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <MenuBookIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Courses</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Create your first course (e.g., Mathematics, English, Biology)
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Course
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Credits</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((course: CourseWithRelations) => (
                  <TableRow key={course.id}>
                    <TableCell className="font-medium">{course.code}</TableCell>
                    <TableCell>{course.name}</TableCell>
                    <TableCell>{course.programs?.name || "N/A"}</TableCell>
                    <TableCell>{course.credits || "N/A"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(course)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <EditIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(course.id)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <DeleteIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                      </div>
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
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
                <Label htmlFor="credits">Credits / Hours</Label>
                <Input
                  id="credits"
                  type="number"
                  min="1"
                  max="20"
                  value={formData.credits}
                  onChange={(e) =>
                    setFormData({ ...formData, credits: parseInt(e.target.value) })
                  }
                />
              </div>
            </div>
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
      />
    </>
  );
}
