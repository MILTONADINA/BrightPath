import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SchoolIcon from "@mui/icons-material/School";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { usePrograms, useCreateProgram, useUpdateProgram, useDeleteProgram } from "@/hooks/useAcademicData";
import { Program, ProgramFormData } from "@/types/database";
import { useCountryPreset } from "@/hooks/useCountryPreset";
import { useAuth } from "@/contexts/AuthContext";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function ProgramsTab() {
  const { profile } = useAuth();
  const { data: programs, isLoading } = usePrograms();
  const { getEducationLevels } = useCountryPreset(profile?.tenant_id || "");
  const createMutation = useCreateProgram();
  const updateMutation = useUpdateProgram();
  const deleteMutation = useDeleteProgram();

  const educationLevels = getEducationLevels();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [formData, setFormData] = useState<ProgramFormData>({
    name: "",
    level: "",
    duration_years: 1,
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingProgram(null);
    setFormData({
      name: "",
      level: "",
      duration_years: 1,
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (program: Program) => {
    setEditingProgram(program);
    setFormData({
      name: program.name,
      level: program.level,
      duration_years: program.duration_years || 1,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingProgram) {
      await updateMutation.mutateAsync({
        id: editingProgram.id,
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
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Programs</CardTitle>
            </div>
            <Button onClick={handleCreate} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
              <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Program
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!programs || programs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <SchoolIcon className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Programs</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Create your first program (e.g., Form 1, Grade 8, Year 1)
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <AddIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Program
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Duration (Years)</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {programs.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell className="font-medium">{program.name}</TableCell>
                    <TableCell>{program.level}</TableCell>
                    <TableCell>{program.duration_years || "N/A"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(program)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <EditIcon className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(program.id)}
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
              {editingProgram ? "Edit Program" : "Add Program"}
            </DialogTitle>
            <DialogDescription>
              {editingProgram
                ? "Update the program details"
                : "Create a new academic program (e.g., Form 1, Grade 8)"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Program Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Form 1, Grade 8, Year 1"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="level" className="text-sm md:text-base">Level *</Label>
                <Select
                  value={formData.level}
                  onValueChange={(value) =>
                    setFormData({ ...formData, level: value })
                  }
                  required
                >
                  <SelectTrigger id="level" className="h-10 md:h-11">
                    <SelectValue placeholder="Select educational level" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    <ScrollArea className="h-[200px]">
                      {educationLevels.length > 0 ? (
                        educationLevels.map((level: { key: string; label: string }) => (
                          <SelectItem key={level.key} value={level.label}>
                            {level.label}
                          </SelectItem>
                        ))
                      ) : (
                        <>
                          <SelectItem value="Pre-Primary">Pre-Primary</SelectItem>
                          <SelectItem value="Primary School">Primary School</SelectItem>
                          <SelectItem value="Secondary School">Secondary School</SelectItem>
                          <SelectItem value="High School">High School</SelectItem>
                          <SelectItem value="University">University</SelectItem>
                          <SelectItem value="Vocational">Vocational</SelectItem>
                        </>
                      )}
                    </ScrollArea>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration_years">Duration (Years)</Label>
                <Input
                  id="duration_years"
                  type="number"
                  min="1"
                  max="10"
                  value={formData.duration_years}
                  onChange={(e) =>
                    setFormData({ ...formData, duration_years: parseInt(e.target.value) })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingProgram ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Program"
        description="Are you sure you want to delete this program? This will affect related classes and courses. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
