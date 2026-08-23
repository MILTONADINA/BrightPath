import { useState, useEffect } from "react";
import AddIcon from "@mui/icons-material/Add";
import {
  useFeeStructures,
  useCreateFeeStructure,
  useUpdateFeeStructure,
  useDeleteFeeStructure,
  useAcademicYearsDirect,
  useFeeStats,
  FeeStructure
} from "@/hooks/useFees";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";
import {
  FeeStructureTable,
  FeeStructureDialog,
  type FeeStructureForm,
} from "./FeeProfilesComponents";
import { resolveNamedFeeCurrency } from "@/lib/fee-currency";
import { isExactMoneyAtLeast, normalizeExactMoney } from "@/lib/exact-money";
import { ErrorState } from "@/components/shared/ErrorState";

export default function FeeProfiles() {
  const { toast } = useToast();

  const { data: feeStructures, isLoading, error: structuresError, refetch: refetchStructures } = useFeeStructures();
  const { data: feeStats, error: statsError, refetch: refetchStats } = useFeeStats();
  const { data: academicYears, error: yearsError, refetch: refetchYears } = useAcademicYearsDirect();

  // INV-MONEY-001: fee_structures has no currency column, so its unit must
  // come from the tenant-scoped /finance/stats contract, never a formatter default.
  const feeCurrency = resolveNamedFeeCurrency(feeStats?.currency);

  const createMutation = useCreateFeeStructure();
  const updateMutation = useUpdateFeeStructure();
  const deleteMutation = useDeleteFeeStructure();

  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [formData, setFormData] = useState<FeeStructureForm>({
    name: "",
    amount: "",
    category: "tuition",
    billing_frequency: "per_term",
    academic_year_id: "",
    is_active: true,
    is_mandatory: true
  });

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
      amount: "",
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
      amount: normalizeExactMoney(structure.amount) ?? "",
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

    // FinanceCreateFeeStructureDto.amount is @IsExactMoney with min 0.01 — an
    // exact decimal STRING. Mirror that floor AND the 2-decimal shape here (this
    // also catches an empty/unparseable amount field) so the user gets inline
    // guidance instead of a confusing 400 toast.
    if (!formData.name || !isExactMoneyAtLeast(formData.amount, "0.01") || !formData.academic_year_id) {
      toast({ title: "Validation Error", description: "Please check all required fields. Amount must be at least 0.01 with at most 2 decimal places.", variant: "destructive" });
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

  // INV-TRUTH-001: failed fee/year reads must not render an empty table or
  // silently seed a blank academic-year selection.
  const readError = structuresError || statsError || yearsError;
  if (readError) return <ErrorState error={readError} title="Failed to load fee structures"
    retry={() => void Promise.all([refetchStructures(), refetchStats(), refetchYears()])} />;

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

      <FeeStructureTable
        isLoading={isLoading}
        filteredStructures={filteredStructures}
        feeCurrency={feeCurrency}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onEdit={handleEdit}
        onDelete={setDeleteId}
      />

      <FeeStructureDialog
        isOpen={isDialogOpen}
        setIsOpen={setIsDialogOpen}
        editingId={editingId}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmit}
        isBusy={isBusy}
        feeCurrency={feeCurrency}
        academicYears={academicYears}
      />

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
