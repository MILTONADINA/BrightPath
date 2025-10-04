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
import type { ClassSection } from "@/types/common";
import { ClassSectionWithProgram } from "@/types/database";

export function ClassSectionsTab() {
  const { data: classSections, isLoading } = useClassSections();
  const { data: programs } = usePrograms();
  const { data: academicYears } = useAcademicYears();
  const createMutation = useCreateClassSection();
  const updateMutation = useUpdateClassSection();
  const deleteMutation = useDeleteClassSection();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ClassSection | null>(null);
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

  const handleEdit = (section: ClassSection) => {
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
    if (confirm("Are you sure you want to delete this class section? This will affect student enrollments.")) {
      await deleteMutation.mutateAsync(id);
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Class Sections</CardTitle>
            </div>
            <Button onClick={handleCreate} disabled={!programs || programs.length === 0}>
              <Plus className="mr-2 h-4 w-4" />
              Add Class Section
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!programs || programs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Programs</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Please create a program first before adding class sections
              </p>
            </div>
          ) : !classSections || classSections.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Class Sections</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create your first class section (e.g., Form 1 East, Grade 8A)
              </p>
              <Button onClick={handleCreate}>
                <Plus className="mr-2 h-4 w-4" />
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
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(section as any)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(section.id)}
                        >
                          <Trash2 className="h-4 w-4" />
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
    </>
  );
}