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
import { useCreateFeeProfile, useUpdateFeeProfile } from "@/hooks/useFees";
import { useClassSections, useTerms } from "@/hooks/useAcademicData";
import type { FeeProfile, ClassSectionWithProgram } from "@/types/database";
import { Box } from "@mui/material";

interface CreateFeeProfileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feeProfile?: FeeProfile;
}

export function CreateFeeProfileDialog({ open, onOpenChange, feeProfile }: CreateFeeProfileDialogProps) {
  const createMutation = useCreateFeeProfile();
  const updateMutation = useUpdateFeeProfile();
  const { data: classSections } = useClassSections();
  const { data: terms } = useTerms();

  const [formData, setFormData] = useState({
    name: "",
    amount: 0,
    description: "",
    class_section_id: "",
    term_id: "",
    is_mandatory: true,
  });

  useEffect(() => {
    if (feeProfile) {
      setFormData({
        name: feeProfile.name,
        amount: feeProfile.amount,
        description: feeProfile.description || "",
        class_section_id: feeProfile.class_section_id || "",
        term_id: feeProfile.term_id || "",
        is_mandatory: feeProfile.is_mandatory ?? true,
      });
    } else {
      setFormData({
        name: "",
        amount: 0,
        description: "",
        class_section_id: "",
        term_id: "",
        is_mandatory: true,
      });
    }
  }, [feeProfile, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      ...formData,
      class_section_id: formData.class_section_id || null,
      term_id: formData.term_id || null,
      description: formData.description || null,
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

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class_section_id">Class Section (Optional)</Label>
              <Select
                value={formData.class_section_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, class_section_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All classes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Classes</SelectItem>
                  {classSections?.map((section: ClassSectionWithProgram) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="term_id">Term (Optional)</Label>
              <Select
                value={formData.term_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, term_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="All terms" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Terms</SelectItem>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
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
