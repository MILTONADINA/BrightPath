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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTerms, useCreateTerm, useUpdateTerm, useDeleteTerm } from "@/hooks/useAcademicData";
import { useAcademicYears } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { Term, TermFormData } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function TermsTab() {
  const { data: allTerms, isLoading } = useTerms();
  const { data: academicYears } = useAcademicYears();
  const createMutation = useCreateTerm();
  const updateMutation = useUpdateTerm();
  const deleteMutation = useDeleteTerm();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<Term | null>(null);
  const [formData, setFormData] = useState<TermFormData>({
    academic_year_id: "",
    name: "",
    term_number: 1,
    start_date: "",
    end_date: "",
    is_current: false,
  });
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const handleCreate = () => {
    setEditingTerm(null);
    setFormData({
      academic_year_id: "",
      name: "",
      term_number: 1,
      start_date: "",
      end_date: "",
      is_current: false,
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (term: Term) => {
    setEditingTerm(term);
    setFormData({
      academic_year_id: term.academic_year_id,
      name: term.name,
      term_number: term.term_number,
      start_date: term.start_date,
      end_date: term.end_date,
      is_current: term.is_current ?? false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (editingTerm) {
      await updateMutation.mutateAsync({
        id: editingTerm.id,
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
              <CardTitle className="text-2xl sm:text-xl md:text-lg">Terms</CardTitle>
            </div>
            <Button onClick={handleCreate} disabled={!academicYears || academicYears.length === 0} className="w-full sm:w-auto h-12 sm:h-10 md:h-9 touch-manipulation">
              <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
              Add Term
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!academicYears || academicYears.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <Calendar className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Academic Years</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Please create an academic year first before adding terms
              </p>
            </div>
          ) : !allTerms || allTerms.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-12 text-center px-4">
              <Calendar className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mb-6 sm:mb-4" />
              <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No Terms</h3>
              <p className="text-base sm:text-sm text-muted-foreground mb-6 sm:mb-4">
                Get started by creating your first term
              </p>
              <Button onClick={handleCreate} className="h-12 sm:h-10 md:h-9 touch-manipulation">
                <Plus className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                Add Term
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allTerms.map((term) => (
                  <TableRow key={term.id}>
                    <TableCell className="font-medium">Term {term.term_number}</TableCell>
                    <TableCell>{term.name}</TableCell>
                    <TableCell>{format(new Date(term.start_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{format(new Date(term.end_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      {term.is_current ? (
                        <Badge variant="default">Current</Badge>
                      ) : (
                        <Badge variant="secondary">Inactive</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2 sm:gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(term)}
                          className="h-11 w-11 sm:h-10 sm:w-10 md:h-9 md:w-9 touch-manipulation"
                        >
                          <Pencil className="h-5 w-5 sm:h-4 sm:w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(term.id)}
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
              {editingTerm ? "Edit Term" : "Add Term"}
            </DialogTitle>
            <DialogDescription>
              {editingTerm
                ? "Update the term details"
                : "Create a new term for an academic year"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="academic_year_id">Academic Year *</Label>
                <Select
                  value={formData.academic_year_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, academic_year_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select academic year" />
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears?.map((year) => (
                      <SelectItem key={year.id} value={year.id}>
                        {year.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Term Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., Term 1, First Term"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="term_number">Term Number *</Label>
                <Select
                  value={formData.term_number.toString()}
                  onValueChange={(value) =>
                    setFormData({ ...formData, term_number: parseInt(value) })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1</SelectItem>
                    <SelectItem value="2">2</SelectItem>
                    <SelectItem value="3">3</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date *</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) =>
                    setFormData({ ...formData, start_date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="end_date">End Date *</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) =>
                    setFormData({ ...formData, end_date: e.target.value })
                  }
                  required
                />
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="is_current"
                  checked={formData.is_current}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_current: checked as boolean })
                  }
                />
                <Label htmlFor="is_current" className="cursor-pointer">
                  Mark as current term
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                {editingTerm ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Term"
        description="Are you sure you want to delete this term? This will affect enrollments and assessments. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
