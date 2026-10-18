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
import {
  usePrograms,
  useCreateProgram,
  useUpdateProgram,
  useDeleteProgram,
  type Program,
} from "@/hooks/useAcademicData";
import { ProgramFormData } from "@/types/database";
import { useCountryPreset } from "@/hooks/useCountryPreset";
import { useAuth } from "@/contexts/AuthContext";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function ProgramsTab() {
  const { profile } = useAuth();
  const { data: programs, isLoading, error, refetch } = usePrograms();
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
    try {
      if (editingProgram) {
        await updateMutation.mutateAsync({
          id: editingProgram.id,
          data: formData,
        });
      } else {
        await createMutation.mutateAsync(formData);
      }
      setIsDialogOpen(false);
    } catch {
      // useCreateProgram / useUpdateProgram onError already toasts the failure; keep the dialog open
    }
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

  if (error || programs === undefined) {
    return (
      <ErrorState
        error={error}
        title="Programs unavailable"
        message={error ? undefined : "School scope is unavailable, so programs cannot be loaded."}
        retry={() => void refetch()}
      />
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <div>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Programs</CardTitle>
            </div>
            <Button onClick={handleCreate} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Add Program
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {!programs || programs.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <SchoolIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Programs</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                Create your first program (e.g., Form 1, Grade 8, Year 1)
              </Box>
              <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Add Program
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead>Duration (Years)</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {programs.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{program.name}</TableCell>
                    <TableCell>{program.level}</TableCell>
                    <TableCell>{program.duration_years || "N/A"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(program)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Edit ${program.name}`}
                        >
                          <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => { void handleDelete(program.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Delete ${program.name}`}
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
              {editingProgram ? "Edit Program" : "Add Program"}
            </DialogTitle>
            <DialogDescription>
              {editingProgram
                ? "Update the program details"
                : "Create a new academic program (e.g., Form 1, Grade 8)"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="level" sx={{ fontSize: { md: '1rem' } }}>Level *</Label>
                <Select
                  value={formData.level}
                  onValueChange={(value) =>
                    setFormData({ ...formData, level: value })
                  }
                  required
                >
                  <SelectTrigger id="level">
                    <SelectValue placeholder="Select educational level" />
                  </SelectTrigger>
                  <SelectContent>
                    <ScrollArea sx={{ height: '200px' }}>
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
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>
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
        errorReported
      />
    </>
  );
}
