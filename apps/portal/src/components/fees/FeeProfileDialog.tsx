import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  useCreateFeeProfile,
  useUpdateFeeProfile,
  useAcademicYearsDirect,
} from "@/hooks/useFees";
import type { FeeProfile } from "@/types/database";
import type { CreateFeeStructureInput } from "@/lib/api/financial/types";
import { Box } from "@mui/material";

interface CreateFeeProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feeProfile?: FeeProfile;
}

const FEE_CATEGORIES: CreateFeeStructureInput["category"][] = [
  "tuition",
  "boarding",
  "transport",
  "activity",
  "exam",
  "uniform",
  "books",
  "lunch",
  "miscellaneous",
];

const BILLING_FREQUENCIES: {
  value: CreateFeeStructureInput["billing_frequency"];
  label: string;
}[] = [
  { value: "one_time", label: "One Time" },
  { value: "per_term", label: "Per Term" },
  { value: "per_semester", label: "Per Semester" },
  { value: "annual", label: "Annual" },
  { value: "monthly", label: "Monthly" },
];

export function CreateFeeProfileDialog({ open, onOpenChange, feeProfile }: CreateFeeProfileDialogProps) {
  const createMutation = useCreateFeeProfile();
  const updateMutation = useUpdateFeeProfile();
  const { data: academicYears } = useAcademicYearsDirect();

  const [formData, setFormData] = useState<{
    name: string;
    amount: number;
    description: string;
    academic_year_id: string;
    category: CreateFeeStructureInput["category"];
    billing_frequency: CreateFeeStructureInput["billing_frequency"];
    is_mandatory: boolean;
  }>({
    name: "",
    amount: 0,
    description: "",
    academic_year_id: "",
    category: "tuition",
    billing_frequency: "per_term",
    is_mandatory: true,
  });

  useEffect(() => {
    if (feeProfile) {
      setFormData({
        name: feeProfile.name,
        amount: feeProfile.amount,
        description: "",
        academic_year_id: feeProfile.academic_year_id || "",
        category: feeProfile.category,
        billing_frequency: feeProfile.billing_frequency,
        is_mandatory: feeProfile.is_mandatory ?? true,
      });
    } else {
      setFormData({
        name: "",
        amount: 0,
        description: "",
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData: CreateFeeStructureInput = {
      academic_year_id: formData.academic_year_id,
      name: formData.name,
      category: formData.category,
      amount: formData.amount,
      billing_frequency: formData.billing_frequency,
      is_mandatory: formData.is_mandatory,
      description: formData.description || undefined,
    };

    if (feeProfile) {
      await updateMutation.mutateAsync({
        id: feeProfile.id,
        data: submitData,
      });
    } else {
      await createMutation.mutateAsync(submitData);
    }

    onOpenChange(false);
  };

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
        <form onSubmit={handleSubmit}>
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="amount">Amount (KES) *</Label>
              <Input
                id="amount"
                type="number"
                min="0"
                step="0.01"
                value={formData.amount}
                onChange={(e) =>
                  setFormData({ ...formData, amount: parseFloat(e.target.value) })
                }
                required
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="category">Category *</Label>
              <Select
                value={formData.category}
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    category: value as CreateFeeStructureInput["category"],
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {FEE_CATEGORIES.map((category) => (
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
                onValueChange={(value) =>
                  setFormData({
                    ...formData,
                    billing_frequency:
                      value as CreateFeeStructureInput["billing_frequency"],
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select billing frequency" />
                </SelectTrigger>
                <SelectContent>
                  {BILLING_FREQUENCIES.map((freq) => (
                    <SelectItem key={freq.value} value={freq.value}>
                      {freq.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Optional description of this fee"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="is_mandatory"
                checked={formData.is_mandatory}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_mandatory: checked as boolean })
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
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {feeProfile ? "Update" : "Create"} Fee Profile
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
