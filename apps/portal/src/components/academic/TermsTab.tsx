import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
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
import { useTerms, useCreateTerm, useUpdateTerm, useDeleteTerm, useAcademicYears } from "@/hooks/useAcademicData";
import { format } from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { Term, TermFormData } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { toast } from "sonner";
import { Box } from "@mui/material";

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
    number: 1,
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
      number: 1,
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
      number: term.number,
      start_date: term.start_date,
      end_date: term.end_date,
      is_current: term.is_current ?? false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate end date is after start date
    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);

      if (endDate <= startDate) {
        toast.error("End date must be after start date");
        return;
      }
    }

    // Check for overlapping terms in the same academic year
    if (allTerms && formData.academic_year_id) {
      const overlappingTerm = allTerms.find((term) => {
        // Skip the current term if editing
        if (editingTerm && term.id === editingTerm.id) return false;

        // Only check terms in the same academic year
        if (term.academic_year_id !== formData.academic_year_id) return false;

        const termStart = new Date(term.start_date);
        const termEnd = new Date(term.end_date);
        const newStart = new Date(formData.start_date);
        const newEnd = new Date(formData.end_date);

        // Check if dates overlap
        return (
          (newStart >= termStart && newStart <= termEnd) ||
          (newEnd >= termStart && newEnd <= termEnd) ||
          (newStart <= termStart && newEnd >= termEnd)
        );
      });

      if (overlappingTerm) {
        toast.error(`This term overlaps with "${overlappingTerm.name}". Please adjust the dates.`);
        return;
      }
    }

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
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 } }}>
            <div>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Terms</CardTitle>
            </div>
            <Button onClick={handleCreate} disabled={!academicYears || academicYears.length === 0} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Create
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {!academicYears || academicYears.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Academic Years</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                Please create an academic year first before adding terms
              </Box>
            </Box>
          ) : !allTerms || allTerms.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { sm: 6 }, textAlign: 'center', px: 2 }}>
              <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { sm: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Terms</Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary', mb: { sm: 2 } }}>
                Get started by creating your first term
              </Box>
              <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Add Term
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {allTerms.map((term) => (
                  <TableRow key={term.id}>
                    <TableCell sx={{ fontWeight: 500 }}>Term {term.number}</TableCell>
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
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { sm: 0.5 } }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(term)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                        >
                          <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(term.id)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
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
              {editingTerm ? "Edit Term" : "Add Term"}
            </DialogTitle>
            <DialogDescription>
              {editingTerm
                ? "Update the term details"
                : "Create a new term for an academic year"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>


              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="name">Term Name *</Label>
                <Input
                  id="name"
                  name="term-name"
                  placeholder="e.g., Term 1, First Term"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                  aria-label="Term name"
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Enter a name for this term (e.g., Term 1, First Term)</Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="term_number">Term Number *</Label>
                <Select
                  value={formData.number.toString()}
                  onValueChange={(value) =>
                    setFormData({ ...formData, number: parseInt(value) })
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
                    <SelectItem value="4">4</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start_date">Start Date *</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={(e) =>
                    setFormData({ ...formData, start_date: e.target.value })
                  }
                  min="2020-01-01"
                  max="2050-12-31"
                  /* className kept: WebKit date picker indicator needs CSS pseudo-element selector for dark mode */
                  sx={{ '&::-webkit-calendar-picker-indicator': { filter: (theme) => theme.palette.mode === 'dark' ? 'invert(1)' : 'none' } }}
                  required
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Type or pick a date (2020-2050)</Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end_date">End Date *</Label>
                <Input
                  id="end_date"
                  type="date"
                  value={formData.end_date}
                  onChange={(e) =>
                    setFormData({ ...formData, end_date: e.target.value })
                  }
                  min={formData.start_date || "2020-01-01"}
                  max="2050-12-31"
                  /* className kept: WebKit date picker indicator needs CSS pseudo-element selector for dark mode */
                  sx={{ '&::-webkit-calendar-picker-indicator': { filter: (theme) => theme.palette.mode === 'dark' ? 'invert(1)' : 'none' } }}
                  required
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{formData.start_date ? "Must be after start date" : "Type or pick a date (2020-2050)"}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, pt: 1 }}>
                <Checkbox
                  id="is_current"
                  checked={formData.is_current}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_current: checked as boolean })
                  }
                />
                <Label htmlFor="is_current" sx={{ cursor: 'pointer' }}>
                  Mark as current term
                </Label>
              </Box>
            </Box>
            {/* Spacer to prevent footer from blocking checkbox */}
            <Box sx={{ height: 16 }}></Box>
            <DialogFooter sx={{ flexDirection: { sm: 'row' }, gap: 1 }}>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} sx={{ width: { sm: 'auto' } }}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} sx={{ width: { sm: 'auto' } }}>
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
