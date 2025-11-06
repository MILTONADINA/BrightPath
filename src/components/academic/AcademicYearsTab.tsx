import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, Calendar } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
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
import { useAcademicYears, useCreateAcademicYear, useUpdateAcademicYear, useDeleteAcademicYear } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import type { AcademicYear } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function AcademicYearsTab() {
  const { data: academicYears, isLoading } = useAcademicYears();
  const createMutation = useCreateAcademicYear();
  const updateMutation = useUpdateAcademicYear();
  const deleteMutation = useDeleteAcademicYear();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<AcademicYear | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    start_date: "",
    end_date: "",
    is_current: false,
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingYear(null);
    setFormData({ name: "", start_date: "", end_date: "", is_current: false });
    setIsDialogOpen(true);
  };

  const handleEdit = (year: AcademicYear) => {
    setEditingYear(year);
    setFormData({
      name: year.name,
      start_date: year.start_date,
      end_date: year.end_date,
      is_current: year.is_current || false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingYear) {
      await updateMutation.mutateAsync({
        id: editingYear.id,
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
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 sm:gap-2">
            <div>
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Academic Years</CardTitle>
            </div>
            <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 text-base sm:text-sm touch-manipulation">
              <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Academic Year
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!academicYears || academicYears.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-6 sm:px-4">
              <Calendar className="h-16 w-16 sm:h-14 sm:w-14 md:h-12 md:w-12 text-muted-foreground mb-5 sm:mb-4" />
              <h3 className="text-2xl sm:text-xl md:text-lg font-semibold mb-3 sm:mb-2">No Academic Years</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Get started by creating your first academic year
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 text-base sm:text-sm touch-manipulation">
                <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Academic Year
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto -mx-6 sm:-mx-5 md:-mx-4 px-6 sm:px-5 md:px-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-base sm:text-sm">Name</TableHead>
                      <TableHead className="text-base sm:text-sm">Start Date</TableHead>
                      <TableHead className="text-base sm:text-sm">End Date</TableHead>
                      <TableHead className="text-base sm:text-sm">Status</TableHead>
                      <TableHead className="text-right text-base sm:text-sm">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {academicYears.map((year) => (
                      <TableRow key={year.id}>
                        <TableCell className="font-medium text-base sm:text-sm">{year.name}</TableCell>
                        <TableCell className="text-base sm:text-sm">{format(new Date(year.start_date), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-base sm:text-sm">{format(new Date(year.end_date), "MMM d, yyyy")}</TableCell>
                        <TableCell>
                          {year.is_current ? (
                            <Badge variant="default" className="text-sm sm:text-xs">Current</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-sm sm:text-xs">Inactive</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-3 sm:gap-2">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(year)}
                              className="h-11 w-11 sm:h-9 sm:w-9 touch-manipulation"
                            >
                              <Pencil className="h-5 w-5 sm:h-4 sm:w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(year.id)}
                              className="h-11 w-11 sm:h-9 sm:w-9 touch-manipulation"
                            >
                              <Trash2 className="h-5 w-5 sm:h-4 sm:w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-sm sm:text-xs text-muted-foreground mt-3 sm:mt-2 text-center md:hidden">
                ← Scroll horizontally to see more →
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-[90vw] md:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl sm:text-xl md:text-lg">
              {editingYear ? "Edit Academic Year" : "Add Academic Year"}
            </DialogTitle>
            <DialogDescription className="text-base sm:text-sm">
              {editingYear
                ? "Update the academic year details"
                : "Create a new academic year for your school"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-5 sm:space-y-4 py-5 sm:py-4">
              <div className="space-y-2.5 sm:space-y-2">
                <Label htmlFor="name" className="text-base sm:text-sm">Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., 2025 Academic Year"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className="h-12 sm:h-10 text-base sm:text-sm"
                  required
                />
              </div>
              <div className="space-y-2.5 sm:space-y-2">
                <Label htmlFor="start_date" className="text-base sm:text-sm">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) =>
                    setFormData({ ...formData, start_date: e.target.value })
                  }
                  className="h-12 sm:h-10 text-base sm:text-sm"
                  required
                />
              </div>
              <div className="space-y-2.5 sm:space-y-2">
                <Label htmlFor="end_date" className="text-base sm:text-sm">End Date</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) =>
                    setFormData({ ...formData, end_date: e.target.value })
                  }
                  className="h-12 sm:h-10 text-base sm:text-sm"
                  required
                />
              </div>
              <div className="flex items-center space-x-3 sm:space-x-2">
                <Checkbox
                  id="is_current"
                  checked={formData.is_current}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_current: checked as boolean })
                  }
                  className="h-6 w-6 sm:h-5 sm:w-5"
                />
                <Label htmlFor="is_current" className="cursor-pointer text-base sm:text-sm">
                  Mark as current academic year
                </Label>
              </div>
            </div>
            <DialogFooter className="gap-3 sm:gap-2">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} className="h-12 sm:h-10 text-base sm:text-sm touch-manipulation">
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} className="h-12 sm:h-10 text-base sm:text-sm touch-manipulation">
                {editingYear ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Academic Year"
        description="Are you sure you want to delete this academic year? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
