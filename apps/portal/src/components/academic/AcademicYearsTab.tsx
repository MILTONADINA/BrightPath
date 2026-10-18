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
// prettier-ignore
import { useAcademicYears, useCreateAcademicYear, useUpdateAcademicYear, useDeleteAcademicYear, type AcademicYear } from "@/hooks/useAcademicData";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { dbDateLabel, formatDbDate } from "@/lib/db-calendar-date";
export function AcademicYearsTab() {
  const { hasRole } = useAuth();
  if (!hasRole("admin")) {
    return <ErrorState title="Academic structure unavailable"
      message="Academic-year management is restricted to school administrators." />;
  }
  return <AcademicYearsManager />;
}
function AcademicYearsManager() {
  const { data: academicYears, isLoading, error, refetch } = useAcademicYears();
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
    setFormData({
      name: "",
      start_date: "",
      end_date: "",
      is_current: false,
    });
    setIsDialogOpen(true);
  };
  const handleEdit = (year: AcademicYear) => {
    setEditingYear(year);
    setFormData({
      name: year.name,
      start_date: dbDateLabel(year.start_date) ?? "",
      end_date: dbDateLabel(year.end_date) ?? "",
      is_current: year.is_current || false,
    });
    setIsDialogOpen(true);
  };
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (formData.start_date && formData.end_date) {
        const startDate = dbDateLabel(formData.start_date);
        const endDate = dbDateLabel(formData.end_date);
        if (!startDate || !endDate || endDate <= startDate) {
          toast.error("End date must be after start date");
          return;
        }
      }
      if (editingYear) {
        await updateMutation.mutateAsync({ id: editingYear.id, data: formData });
      } else {
        await createMutation.mutateAsync(formData);
      }
      setIsDialogOpen(false);
    } catch { /* useCreateAcademicYear / useUpdateAcademicYear onError already toasts the failure; keep the dialog open */ }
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
    return <Box>Loading...</Box>;
  }
  if (error) {
    return (
      <ErrorState error={error} title="Academic years unavailable"
        message="We couldn't verify the academic-year inventory. Retry before creating or changing academic structure."
        retry={() => void refetch()} />
    );
  }
  return (
    <>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: { xs: 2, sm: 1 } }}>
            <Box>
              <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Academic Years</CardTitle>
            </Box>
            <Button onClick={handleCreate} sx={{ width: { sm: 'auto' }, height: { md: 36 } }}>
              <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
              Add Academic Year
            </Button>
          </Box>
        </CardHeader>
        <CardContent>
          {academicYears?.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { xs: 8, sm: 6 }, textAlign: 'center', px: 2 }}>
              <CalendarTodayIcon sx={{ height: { sm: 48 }, width: { sm: 48 }, color: 'text.secondary', mb: { sm: 2 } }} />
              <Box component="h3" sx={{ fontSize: { xs: '1.5rem', sm: '1.125rem' }, fontWeight: 600, mb: { xs: 1.5, sm: 1 } }}>No Academic Years</Box>
              <Box component="p" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', mb: { xs: 3, sm: 2 } }}>
                Get started by creating your first academic year
              </Box>
              <Button onClick={handleCreate} sx={{ height: { md: 36 } }}>
                <AddIcon sx={{ mr: 1, height: { sm: 16 }, width: { sm: 16 } }} />
                Add Academic Year
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Start Date</TableHead>
                  <TableHead>End Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {academicYears?.map((year) => (
                  <TableRow key={year.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{year.name}</TableCell>
                    <TableCell>{formatDbDate(year.start_date, "MMM d, yyyy")}</TableCell>
                    <TableCell>{formatDbDate(year.end_date, "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      {year.is_current ? (
                        <Badge variant="default">Current</Badge>
                      ) : (
                        <Badge variant="secondary">Past</Badge>
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: { xs: 1, sm: 0.5 } }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(year)}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Edit ${year.name}`}
                        >
                          <EditIcon sx={{ height: { sm: 16 }, width: { sm: 16 } }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => { void handleDelete(year.id); /* handleDelete only opens the confirm dialog; the delete runs in confirmDelete, whose errors ConfirmationDialog catches and reports */ }}
                          sx={{ height: { md: 36 }, width: { md: 36 } }}
                          aria-label={`Delete ${year.name}`}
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
              {editingYear ? "Edit Academic Year" : "Add Academic Year"}
            </DialogTitle>
            <DialogDescription>
              {editingYear
                ? "Update the academic year details"
                : "Create a new academic year for your school"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., 2024-2025"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start_date">Start Date</Label>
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
                <Box component="p" sx={{  color: 'text.secondary' ,  fontSize: '0.75rem'  }}>Type or pick a date (2020-2050)</Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end_date">End Date</Label>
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
                <Box component="p" sx={{  color: 'text.secondary' ,  fontSize: '0.75rem'  }}>{formData.start_date ? "Must be after start date" : "Type or pick a date (2020-2050)"}</Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 1 }}>
                <Checkbox
                  id="is_current"
                  checked={formData.is_current}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_current: checked as boolean })
                  }
                />
                <Label htmlFor="is_current" sx={{ cursor: 'pointer' }}>
                  Mark as current academic year
                </Label>
              </Box>
            </Box>

            {/* Spacer to prevent footer from blocking checkbox */}
            <Box sx={{ height: '1rem' }} />

            <DialogFooter sx={{ flexDirection: { sm: 'row' }, gap: 1 }}>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} sx={{ width: { sm: 'auto' } }}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} sx={{ width: { sm: 'auto' } }}>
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
        description="Are you sure you want to delete this academic year? This will affect all associated terms and classes. This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
        errorReported
      />
    </>
  );
}
