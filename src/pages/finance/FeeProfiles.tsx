
import { useState, useEffect } from "react";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import LabelIcon from "@mui/icons-material/Label";
import SearchIcon from "@mui/icons-material/Search";
import {
  useFeeStructures,
  useCreateFeeStructure,
  useUpdateFeeStructure,
  useDeleteFeeStructure,
  useAcademicYearsDirect,
  FeeStructure
} from "@/hooks/useFees";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToast } from "@/hooks/use-toast";

interface FeeStructureForm {
  name: string;
  amount: number;
  category: string;
  billing_frequency: string;
  academic_year_id: string;
  is_active: boolean;
  is_mandatory: boolean;
}

export default function FeeProfiles() {
  const { toast } = useToast();

  // Queries
  const { data: feeStructures, isLoading } = useFeeStructures();
  const { data: academicYears } = useAcademicYearsDirect();

  // Mutations
  const createMutation = useCreateFeeStructure();
  const updateMutation = useUpdateFeeStructure();
  const deleteMutation = useDeleteFeeStructure();

  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState<FeeStructureForm>({
    name: "",
    amount: 0,
    category: "tuition",
    billing_frequency: "per_term",
    academic_year_id: "",
    is_active: true,
    is_mandatory: true
  });

  // Set default academic year when years are loaded
  useEffect(() => {
    if (academicYears && academicYears.length > 0 && !formData.academic_year_id) {
      const current = academicYears.find(y => y.is_current) || academicYears[0];
      setFormData(prev => ({ ...prev, academic_year_id: current.id }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [academicYears]);

  const filteredStructures = feeStructures?.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenCreate = () => {
    setEditingId(null);
    const defaultYear = academicYears?.find(y => y.is_current)?.id || academicYears?.[0]?.id || "";
    setFormData({
      name: "",
      amount: 0,
      category: "tuition",
      billing_frequency: "per_term",
      academic_year_id: defaultYear,
      is_active: true,
      is_mandatory: true
    });
    setIsDialogOpen(true);
  };

  const handleEdit = (structure: FeeStructure) => {
    setEditingId(structure.id);
    setFormData({
      name: structure.name,
      amount: structure.amount,
      category: structure.category,
      billing_frequency: structure.billing_frequency,
      academic_year_id: structure.academic_year_id,
      is_active: structure.is_active,
      is_mandatory: structure.is_mandatory
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || formData.amount < 0 || !formData.academic_year_id) {
      toast({ title: "Validation Error", description: "Please check all required fields.", variant: "destructive" });
      return;
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData }, {
        onSuccess: () => {
          setIsDialogOpen(false);
          toast({ title: "Updated", description: "Fee structure updated successfully." });
        },
        onError: (err) => toast({ title: "Error", description: err.message, variant: "destructive" })
      });
    } else {
      createMutation.mutate(formData, {
        onSuccess: () => {
          setIsDialogOpen(false);
          toast({ title: "Created", description: "Fee structure created successfully." });
        },
        onError: (err) => toast({ title: "Error", description: err.message, variant: "destructive" })
      });
    }
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteMutation.mutate(deleteId, {
      onSuccess: () => {
        setDeleteId(null);
        toast({ title: "Deleted", description: "Fee structure deleted." });
      },
      onError: (err) => toast({ title: "Error", description: err.message, variant: "destructive" })
    });
  };

  const isBusy = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Fee Structures</h1>
          <p className="text-muted-foreground">
            Define fee structures by academic year and category
          </p>
        </div>
        <Button onClick={handleOpenCreate}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Structure
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle className="flex items-center gap-2">
                <LabelIcon className="h-5 w-5" />
                Fee Structures
              </CardTitle>
              <CardDescription>Manage tuition, boarding, and other fees</CardDescription>
            </div>
            <div className="relative w-64">
              <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search fees..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8"><CircularProgress className="animate-spin h-8 w-8" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStructures?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No fee structures found. Create one to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStructures?.map((structure) => (
                    <TableRow key={structure.id}>
                      <TableCell className="font-medium">
                        {structure.name}
                        {!structure.is_active && <Badge variant="secondary" className="ml-2">Inactive</Badge>}
                      </TableCell>
                      <TableCell>{formatCurrency(structure.amount)}</TableCell>
                      <TableCell className="capitalize">{structure.category}</TableCell>
                      <TableCell className="capitalize">{structure.billing_frequency.replace('_', ' ')}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          {structure.is_mandatory && <Badge variant="outline">Mandatory</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(structure)}>
                          <EditIcon className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive" onClick={() => setDeleteId(structure.id)}>
                          <DeleteIcon className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Fee Structure" : "Create Fee Structure"}</DialogTitle>
            <DialogDescription>Define the details for this fee.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Academic Year</Label>
              <Select
                value={formData.academic_year_id}
                onValueChange={(val) => setFormData({ ...formData, academic_year_id: val })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears?.map(year => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name} {year.is_current && "(Current)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Name</Label>
              <Input
                placeholder="e.g. Term 1 Tuition"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Amount</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.amount}
                  onChange={e => setFormData({ ...formData, amount: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(val) => setFormData({ ...formData, category: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="tuition">Tuition</SelectItem>
                    <SelectItem value="boarding">Boarding</SelectItem>
                    <SelectItem value="transport">Transport</SelectItem>
                    <SelectItem value="activity">Activity</SelectItem>
                    <SelectItem value="lunch">Lunch</SelectItem>
                    <SelectItem value="miscellaneous">Miscellaneous</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Billing Frequency</Label>
              <Select
                value={formData.billing_frequency}
                onValueChange={(val) => setFormData({ ...formData, billing_frequency: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="one_time">One Time</SelectItem>
                  <SelectItem value="per_term">Per Term</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex space-x-6 pt-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_mandatory"
                  aria-label="Mark fee as mandatory"
                  checked={formData.is_mandatory}
                  onChange={e => setFormData({ ...formData, is_mandatory: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="is_mandatory" className="cursor-pointer">Mandatory</Label>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_active"
                  aria-label="Mark fee as active"
                  checked={formData.is_active}
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="is_active" className="cursor-pointer">Active</Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isBusy}>
                {isBusy && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                {editingId ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Fee Structure"
        description="Are you sure you want to delete this fee structure? This action cannot be undone."
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
