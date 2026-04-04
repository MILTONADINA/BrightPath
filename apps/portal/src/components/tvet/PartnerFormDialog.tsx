import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import AddIcon from "@mui/icons-material/Add";
import { Box } from "@mui/material";

interface PartnerFormData {
  company_name: string;
  industry_sector: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  city: string;
  max_attachment_slots: number;
}

interface FormErrors {
  company_name?: string;
  contact_email?: string;
  max_attachment_slots?: string;
}

const MIN_SLOTS = 1;
const MAX_SLOTS = 100;
const DEFAULT_MAX_SLOTS = 5;

interface PartnerFormDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  isEditing: boolean;
  formData: PartnerFormData;
  formErrors: FormErrors;
  isMutating: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onInputChange: (field: keyof PartnerFormData, value: string | number) => void;
  onOpenCreate: () => void;
  onClose: () => void;
}

export function PartnerFormDialog({
  isOpen,
  onOpenChange,
  isEditing,
  formData,
  formErrors,
  isMutating,
  onSubmit,
  onInputChange,
  onOpenCreate,
  onClose,
}: PartnerFormDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); else onOpenChange(true); }}>
      <DialogTrigger asChild>
        <Button onClick={onOpenCreate}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Partner
        </Button>
      </DialogTrigger>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Partner" : "Add Industry Partner"}</DialogTitle>
        </DialogHeader>
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, gridColumn: 'span 2' }}>
              <Label htmlFor="partner-name">Company Name</Label>
              <Input
                id="partner-name"
                value={formData.company_name}
                onChange={e => onInputChange("company_name", e.target.value)}
                placeholder="e.g., ABC Industries Ltd"
                aria-invalid={!!formErrors.company_name}
                aria-describedby={formErrors.company_name ? "name-error" : undefined}
              />
              {formErrors.company_name && (
                <Box component="p" id="name-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {formErrors.company_name}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-sector">Industry Sector</Label>
              <Input
                id="partner-sector"
                value={formData.industry_sector}
                onChange={e => onInputChange("industry_sector", e.target.value)}
                placeholder="e.g., Manufacturing"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-city">City</Label>
              <Input
                id="partner-city"
                value={formData.city}
                onChange={e => onInputChange("city", e.target.value)}
                placeholder="e.g., Nairobi"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-contact">Contact Person</Label>
              <Input
                id="partner-contact"
                value={formData.contact_person}
                onChange={e => onInputChange("contact_person", e.target.value)}
                placeholder="e.g., John Smith"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-email">Email</Label>
              <Input
                id="partner-email"
                type="email"
                value={formData.contact_email}
                onChange={e => onInputChange("contact_email", e.target.value)}
                placeholder="e.g., john@company.com"
                aria-invalid={!!formErrors.contact_email}
                aria-describedby={formErrors.contact_email ? "email-error" : undefined}
              />
              {formErrors.contact_email && (
                <Box component="p" id="email-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {formErrors.contact_email}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-phone">Phone</Label>
              <Input
                id="partner-phone"
                value={formData.contact_phone}
                onChange={e => onInputChange("contact_phone", e.target.value)}
                placeholder="e.g., +254 700 000 000"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="partner-slots">Max Attachment Slots</Label>
              <Input
                id="partner-slots"
                type="number"
                min={MIN_SLOTS}
                max={MAX_SLOTS}
                value={formData.max_attachment_slots}
                onChange={e => onInputChange("max_attachment_slots", parseInt(e.target.value) || DEFAULT_MAX_SLOTS)}
                aria-invalid={!!formErrors.max_attachment_slots}
                aria-describedby={formErrors.max_attachment_slots ? "slots-error" : undefined}
              />
              {formErrors.max_attachment_slots && (
                <Box component="p" id="slots-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                  {formErrors.max_attachment_slots}
                </Box>
              )}
            </Box>
          </Box>
          <Button type="submit" sx={{ width: '100%' }} disabled={isMutating}>
            {isMutating ? "Saving..." : (isEditing ? "Update Partner" : "Add Partner")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
