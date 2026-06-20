/**
 * Add Industry Partner Dialog
 * Form to create a new TVET industry partner. Backed by
 * useCreateTVETPartner -> POST /tvet/partners (tenant derived server-side).
 */

import { useState } from "react";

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
import { useCreateTVETPartner } from "@/hooks/useTvet";
import type { CreatePartnerPayload } from "@/lib/api/tvet";
import Box from "@mui/material/Box";

interface AddPartnerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const emptyForm: CreatePartnerPayload = {
  company_name: "",
  industry_sector: "",
  contact_person: "",
  contact_email: "",
  contact_phone: "",
  city: "",
};

export function AddPartnerDialog({ open, onOpenChange }: AddPartnerDialogProps) {
  const [form, setForm] = useState<CreatePartnerPayload>(emptyForm);
  const createPartner = useCreateTVETPartner();

  const update = (field: keyof CreatePartnerPayload, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleClose = (next: boolean) => {
    if (!next) setForm(emptyForm);
    onOpenChange(next);
  };

  const handleSubmit = () => {
    if (!form.company_name.trim()) return;
    // Only send populated fields — forbidNonWhitelisted + optional DTO fields.
    const payload: CreatePartnerPayload = { company_name: form.company_name.trim() };
    if (form.industry_sector?.trim()) payload.industry_sector = form.industry_sector.trim();
    if (form.contact_person?.trim()) payload.contact_person = form.contact_person.trim();
    if (form.contact_email?.trim()) payload.contact_email = form.contact_email.trim();
    if (form.contact_phone?.trim()) payload.contact_phone = form.contact_phone.trim();
    if (form.city?.trim()) payload.city = form.city.trim();

    createPartner.mutate(payload, {
      onSuccess: () => handleClose(false),
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent sx={{ maxWidth: { sm: "500px" } }}>
        <DialogHeader>
          <DialogTitle>Add Industry Partner</DialogTitle>
          <DialogDescription>
            Register a new company partner for trainee attachments.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: "grid", gap: 2, py: 2 }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="company_name">Company Name *</Label>
            <Input
              id="company_name"
              placeholder="e.g. Acme Engineering Ltd"
              value={form.company_name}
              onChange={(e) => update("company_name", e.target.value)}
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="industry_sector">Industry Sector</Label>
            <Input
              id="industry_sector"
              placeholder="e.g. Manufacturing"
              value={form.industry_sector ?? ""}
              onChange={(e) => update("industry_sector", e.target.value)}
            />
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 2 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="contact_person">Contact Person</Label>
              <Input
                id="contact_person"
                placeholder="Full name"
                value={form.contact_person ?? ""}
                onChange={(e) => update("contact_person", e.target.value)}
              />
            </Box>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                placeholder="City"
                value={form.city ?? ""}
                onChange={(e) => update("city", e.target.value)}
              />
            </Box>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 2 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="contact_email">Contact Email</Label>
              <Input
                id="contact_email"
                type="email"
                placeholder="name@company.com"
                value={form.contact_email ?? ""}
                onChange={(e) => update("contact_email", e.target.value)}
              />
            </Box>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Label htmlFor="contact_phone">Contact Phone</Label>
              <Input
                id="contact_phone"
                placeholder="+254..."
                value={form.contact_phone ?? ""}
                onChange={(e) => update("contact_phone", e.target.value)}
              />
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)} disabled={createPartner.isPending}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!form.company_name.trim() || createPartner.isPending}
          >
            {createPartner.isPending ? "Adding..." : "Add Partner"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
