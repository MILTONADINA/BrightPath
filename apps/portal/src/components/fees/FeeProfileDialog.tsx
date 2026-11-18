import { toast } from "sonner";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCreateFeeProfile, useUpdateFeeProfile, useAcademicYearsDirect } from "@/hooks/useFees";
import type { FeeStructure as FeeProfile } from "@/hooks/useFees";
import type { CreateFeeStructureInput } from "@/lib/api/financial/types";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { FEE_PROFILE_CATEGORIES, FEE_PROFILE_FREQUENCIES, isFeeProfileCategory, isFeeProfileFrequency } from "./fee-profile-dialog-options";
import { isExactMoneyAtLeast, normalizeExactMoney } from "@/lib/exact-money";

interface CreateFeeProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feeProfile?: FeeProfile; currencyCode?: string | null;
}

export function CreateFeeProfileDialog({ open, onOpenChange, feeProfile, currencyCode }: CreateFeeProfileDialogProps) {
  const createMutation = useCreateFeeProfile();
  const updateMutation = useUpdateFeeProfile();
  const { data: academicYears, error: yearsError, refetch: refetchYears } = useAcademicYearsDirect();

  const [formData, setFormData] = useState<{
    name: string;
    // Empty string means "not yet entered" so we never post the backend-rejected
    // 0 default. INV-MONEY-002: the amount stays the user's typed decimal STRING
    // — FinanceCreateFeeStructureDto.amount is @IsExactMoney and rejects a JSON
    // number, and parseFloat here would round it before it ever left the form.
    amount: string;
    academic_year_id: string;
    category: CreateFeeStructureInput["category"];
    billing_frequency: CreateFeeStructureInput["billing_frequency"];
    is_mandatory: boolean;
  }>({
    name: "",
    amount: "",
    academic_year_id: "",
    category: "tuition",
    billing_frequency: "per_term",
    is_mandatory: true,
  });

  useEffect(() => {
    if (feeProfile) {
      if (
        !isFeeProfileCategory(feeProfile.category) ||
        !isFeeProfileFrequency(feeProfile.billing_frequency)
      ) {
        return;
      }
      setFormData({
        name: feeProfile.name,
        amount: normalizeExactMoney(feeProfile.amount) ?? "",
        academic_year_id: feeProfile.academic_year_id || "",
        category: feeProfile.category,
        billing_frequency: feeProfile.billing_frequency,
        is_mandatory: feeProfile.is_mandatory ?? true,
      });
    } else {
      setFormData({
        name: "",
        amount: "",
        academic_year_id: "",
        category: "tuition",
        billing_frequency: "per_term",
        is_mandatory: true,
      });
    }
  }, [feeProfile, open]);

  // Default the academic year to the current/first one for new profiles.
  useEffect(() => {
    if (!feeProfile && academicYears && academicYears.length > 0) {
      setFormData((prev) =>
        prev.academic_year_id
          ? prev
          : {
              ...prev,
              academic_year_id:
                (academicYears.find((y) => y.is_current) || academicYears[0]).id,
            }
      );
    }
  }, [academicYears, feeProfile]);

  const noAcademicYears = !academicYears || academicYears.length === 0;
  // Mirror the backend DTO: amount must be >= 0.01 and academic_year_id a
  // non-empty UUID. Block submit client-side so admins get field-level
  // feedback instead of a raw 400.
  const amountValid = isExactMoneyAtLeast(formData.amount, "0.01");
  const canSubmit =
    formData.name.trim().length > 0 &&
    formData.academic_year_id.length > 0 &&
    amountValid;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    const submitData = {
      academic_year_id: formData.academic_year_id,
      name: formData.name,
      category: formData.category,
      amount: formData.amount,
      billing_frequency: formData.billing_frequency,
      is_mandatory: formData.is_mandatory,
    } satisfies CreateFeeStructureInput;

    try {
      if (feeProfile) {
        await updateMutation.mutateAsync({
          id: feeProfile.id,
          data: submitData,
        });
      } else {
        await createMutation.mutateAsync(submitData);
      }

      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save fee profile");
    }
  };

  // INV-TRUTH-001: an academic-year outage is not evidence that the school has
  // no years; never present the empty warning or editable form on a failed read.
  if (yearsError) return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
    <ErrorState error={yearsError} title="Failed to load academic years" retry={() => void refetchYears()} />
  </DialogContent></Dialog>;
  if (
    feeProfile &&
    (!isFeeProfileCategory(feeProfile.category) ||
      !isFeeProfileFrequency(feeProfile.billing_frequency))
  ) {
    return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent>
      <ErrorState
        error={new Error("The fee profile has an unsupported category or billing frequency.")}
        title="Fee profile cannot be edited"
      />
    </DialogContent></Dialog>;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {feeProfile ? "Edit Fee Profile" : "Create Fee Profile"}
          </DialogTitle>
          <DialogDescription>
            {feeProfile
              ? "Update the fee profile details"
              : "Create a fee template for generating invoices"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => { void handleSubmit(e); }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Fee Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Tuition Fee, Activity Fee, Transport"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="academic_year_id">Academic Year *</Label>
              <Select
                value={formData.academic_year_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, academic_year_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select academic year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears?.map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                      {year.is_current ? " (Current)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {noAcademicYears && (
                <Box sx={{ color: 'error.main', fontSize: '0.8rem' }}>
                  No academic years exist yet. Create an academic year before
                  adding a fee profile.
                </Box>
              )}
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {/* INV-MONEY-001: name the tenant unit, or expose that it is unavailable; never guess KES. */}
              <Label htmlFor="amount">Amount ({currencyCode ?? "currency unavailable"}) *</Label>
              <Input
                id="amount"
                type="number"
                min="0.01"
                step="0.01"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="category">Category *</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => {
                  if (isFeeProfileCategory(value)) {
                    setFormData({ ...formData, category: value });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {FEE_PROFILE_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category.charAt(0).toUpperCase() + category.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="billing_frequency">Billing Frequency *</Label>
              <Select
                value={formData.billing_frequency}
                onValueChange={(value) => {
                  if (isFeeProfileFrequency(value)) {
                    setFormData({ ...formData, billing_frequency: value });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select billing frequency" />
                </SelectTrigger>
                <SelectContent>
                  {FEE_PROFILE_FREQUENCIES.map((freq) => (
                    <SelectItem key={freq.value} value={freq.value}>
                      {freq.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="is_mandatory"
                checked={formData.is_mandatory}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_mandatory: checked === true })
                }
              />
              <Label htmlFor="is_mandatory" sx={{ cursor: 'pointer' }}>
                Mandatory fee (required for all students)
              </Label>
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSubmit || createMutation.isPending || updateMutation.isPending}
            >
              {feeProfile ? "Update" : "Create"} Fee Profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
