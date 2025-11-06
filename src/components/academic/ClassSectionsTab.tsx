import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, Users } from "lucide-react";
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
  useClassSections,
  useCreateClassSection,
  useUpdateClassSection,
  useDeleteClassSection,
} from "@/hooks/useAcademicData";
import { usePrograms, useAcademicYears } from "@/hooks/useAcademicData";
import type { ClassSection, ClassSectionWithProgram } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function ClassSectionsTab() {
  const { data: classSections, isLoading } = useClassSections();
  const { data: programs } = usePrograms();
  const { data: academicYears } = useAcademicYears();
  const createMutation = useCreateClassSection();
  const updateMutation = useUpdateClassSection();
  const deleteMutation = useDeleteClassSection();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ClassSection | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const [formData, setFormData] = useState({
    program_id: "",
    name: "",
    capacity: 40,
    academic_year_id: "",
  });

  const handleCreate = () => {
    setEditingSection(null);
    setFormData({
      program_id: "",
      name: "",
      capacity: 40,
      academic_year_id: "",
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (section: ClassSectionWithProgram) => {
    setEditingSection(section);
    setFormData({
      program_id: section.program_id,
      name: section.name,
      capacity: section.capacity || 40,
      academic_year_id: section.academic_year_id || "",
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      ...formData,
      academic_year_id: formData.academic_year_id || null,
    };

    if (editingSection) {
      await updateMutation.mutateAsync({
        id: editingSection.id,
        data: submitData,
      });
    } else {
      await createMutation.mutateAsync(submitData);
    }

    setIsDialogOpen(false);
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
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
            <Button onClick={handleCreate} disabled={!programs || programs.length === 0} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
              <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Class Section
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!programs || programs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <Users className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Programs</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Please create a program first before adding class sections
              </p>
            </div>
          ) : !classSections || classSections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <Users className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Class Sections</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Create your first class section (e.g., Form 1 East, Grade 8A)
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Class Section
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Program</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classSections.map((section: ClassSectionWithProgram) => (
                  <TableRow key={section.id}>
                    <TableCell className="font-medium">{section.name}</TableCell>
                    <TableCell>{section.programs?.name || "N/A"}</TableCell>
                    <TableCell>{section.capacity || "N/A"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(section)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <Pencil className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(section.id)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <Trash2 className="h-5 w-5 sm:h-4 sm:w-4" />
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
              {editingSection ? "Edit Class Section" : "Add Class Section"}
            </DialogTitle>
            <DialogDescription>
              {editingSection
                ? "Update the class section details"
                : "Create a new class section for a program"}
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
                <Label htmlFor="name">Section Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Form 1 East, Grade 8A, Section A"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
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
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingSection ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Class Section"
        description="Are you sure you want to delete this class section? This will affect student enrollments. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
