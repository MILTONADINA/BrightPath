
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
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Fee Structures</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Define fee structures by academic year and category
          </Box>
        </div>
        <Button onClick={handleOpenCreate}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Structure
        </Button>
      </Box>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LabelIcon sx={{ height: 20, width: 20 }} />
                Fee Structures
              </CardTitle>
              <CardDescription>Manage tuition, boarding, and other fees</CardDescription>
            </div>
            <Box sx={{ position: 'relative', width: '256px' }}>
              <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search fees..."
                sx={{ pl: 4 }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </Box>
          </Box>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress sx={{ animation: 'spin 1s linear infinite', height: 32, width: 32 }} /></Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStructures?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                      No fee structures found. Create one to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredStructures?.map((structure) => (
                    <TableRow key={structure.id}>
                      <TableCell sx={{ fontWeight: 500 }}>
                        {structure.name}
                        {!structure.is_active && <Badge variant="secondary" sx={{ ml: 1 }}>Inactive</Badge>}
                      </TableCell>
                      <TableCell>{formatCurrency(structure.amount)}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{structure.category}</TableCell>
                      <TableCell sx={{ textTransform: 'capitalize' }}>{structure.billing_frequency.replace('_', ' ')}</TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                          {structure.is_mandatory && <Badge variant="outline">Mandatory</Badge>}
                        </Box>
                      </TableCell>
                      <TableCell sx={{ textAlign: 'right' }}>
                        <Button variant="ghost" size="icon" onClick={() => handleEdit(structure)}>
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button variant="ghost" size="icon" sx={{ color: 'error.main' }} onClick={() => setDeleteId(structure.id)}>
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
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
          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Name</Label>
              <Input
                placeholder="e.g. Term 1 Tuition"
                value={formData.name}
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Amount</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.amount}
                  onChange={e => setFormData({ ...formData, amount: Number(e.target.value) })}
                  required
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            </Box>

            <Box sx={{ display: 'flex', gap: 3, pt: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <input
                  type="checkbox"
                  id="is_mandatory"
                  aria-label="Mark fee as mandatory"
                  checked={formData.is_mandatory}
                  onChange={e => setFormData({ ...formData, is_mandatory: e.target.checked })}
                  sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
                />
                <Label htmlFor="is_mandatory" sx={{ cursor: 'pointer' }}>Mandatory</Label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <input
                  type="checkbox"
                  id="is_active"
                  aria-label="Mark fee as active"
                  checked={formData.is_active}
                  onChange={e => setFormData({ ...formData, is_active: e.target.checked })}
                  sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
                />
                <Label htmlFor="is_active" sx={{ cursor: 'pointer' }}>Active</Label>
              </Box>
            </Box>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isBusy}>
                {isBusy && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                {editingId ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </Box>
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
    </Box>
  );
}
