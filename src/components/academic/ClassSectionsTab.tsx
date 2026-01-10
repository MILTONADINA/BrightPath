import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import PeopleIcon from "@mui/icons-material/People";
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
import { useClasses, CreateClassInput, Class as ClassType } from "@/hooks/useClasses";
import { useAcademicYears } from "@/hooks/useAcademicData";
import { useGradeLevels } from "@/hooks/useGradeLevels";
import { useStaff } from "@/hooks/queries/useStaff";
import { toast } from "sonner";
import type { Class } from "@/hooks/useClasses";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function ClassSectionsTab() {
  // Use new hook
  const { classes, isLoading, createClass, updateClass, deleteClass, isCreating, isUpdating } = useClasses();

  // Auxiliary data
  const { data: academicYears } = useAcademicYears();
  const { gradeLevels } = useGradeLevels();
  const { data: staff } = useStaff();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<Class | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [formData, setFormData] = useState({
    name: "",
    capacity: 40,
    academic_year_id: "",
    grade_level_id: "", // Helper to select grade level
    room_number: "",
    class_teacher_id: "",
  });

  const handleCreate = () => {
    setEditingClass(null);
    setFormData({
      name: "",
      capacity: 40,
      academic_year_id: "",
      grade_level_id: "",
      room_number: "",
      class_teacher_id: "",
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (cls: Class) => {
    setEditingClass(cls);
    setFormData({
      name: cls.name,
      capacity: cls.capacity || 40,
      academic_year_id: cls.academic_year_id || "",
      grade_level_id: cls.grade_level_id || "",
      room_number: cls.room_number || "",
      class_teacher_id: cls.class_teacher_id || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      name: formData.name,
      capacity: formData.capacity,
      academic_year_id: formData.academic_year_id || undefined,
      grade_level_id: formData.grade_level_id || undefined,
      room_number: formData.room_number || undefined,
      class_teacher_id: formData.class_teacher_id || undefined,
    };

    try {
      if (editingClass) {
        await updateClass({
          id: editingClass.id,
          data: submitData,
        });
      } else {
        await createClass(submitData);
      }
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Failed to save class", error);
    }
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteClass(deleteConfirmation.id);
      setDeleteConfirmation({ open: false, id: null });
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
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Class Sections</CardTitle>
            </div>
            <Button onClick={handleCreate} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
              <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Class
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!classes || classes.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <PeopleIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Classes</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Create your first class (e.g., Form 1 East, Grade 8A)
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Class
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Grade Level</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classes.map((cls: Class) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell>{cls.grade_levels?.name || "N/A"}</TableCell>
                    <TableCell>{cls.capacity || "N/A"}</TableCell>
                    <TableCell>{cls._count?.student_enrollments || 0}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(cls)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <EditIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(cls.id)}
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
              {editingClass ? "Edit Class" : "Add Class"}
            </DialogTitle>
            <DialogDescription>
              {editingClass
                ? "Update the class details"
                : "Create a new class"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Class Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Form 1 East"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="grade_level_id">Grade Level</Label>
                <Select
                  value={formData.grade_level_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, grade_level_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select grade level" />
                  </SelectTrigger>
                  <SelectContent>
                    {gradeLevels?.map((gl) => (
                      <SelectItem key={gl.id} value={gl.id}>
                        {gl.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="capacity">Capacity</Label>
                <Input
                  id="capacity"
                  type="number"
                  min="1"
                  max="200"
                  value={formData.capacity}
                  onChange={(e) =>
                    setFormData({ ...formData, capacity: parseInt(e.target.value) })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="class_teacher_id">Class Teacher</Label>
                <Select
                  value={formData.class_teacher_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, class_teacher_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class teacher" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {staff?.map((teacher) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.users?.profiles?.full_name || "Unknown Teacher"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="academic_year_id">Academic Year (Optional)</Label>
                <Select
                  value={formData.academic_year_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, academic_year_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select academic year (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {academicYears?.map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isCreating || isUpdating}>
                {editingClass ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Class"
        description="Are you sure you want to delete this class? This will affect student enrollments. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
