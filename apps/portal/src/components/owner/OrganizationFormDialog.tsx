import { useState } from "react";
import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { getConfig } from "@/lib/config";
import { guardAction } from "@/components/shared/guardAction";

export interface OrganizationFormValues {
  name: string;
  billing_contact_email: string;
  billing_contact_phone: string;
  currency: string;
}

interface OrganizationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  /** Namespaces field ids so create + edit dialogs never collide. */
  idPrefix: string;
  initialValues: OrganizationFormValues;
  trigger?: React.ReactNode;
  onSubmit: (values: OrganizationFormValues) => Promise<void> | void;
}

/**
 * Shared create/edit form for owner customer organizations. The parent owns the
 * mutation (POST /organizations vs PATCH /organizations/:id) and refetch; this
 * component only collects field values.
 */
export function OrganizationFormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  idPrefix,
  initialValues,
  trigger,
  onSubmit,
}: OrganizationFormDialogProps) {
  const config = getConfig();
  const [name, setName] = useState(initialValues.name);
  const [email, setEmail] = useState(initialValues.billing_contact_email);
  const [phone, setPhone] = useState(initialValues.billing_contact_phone);
  const [currency, setCurrency] = useState(initialValues.currency || "KES");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`${idPrefix}-name`}>Organization Name</Label>
            <Input
              id={`${idPrefix}-name`}
              placeholder="Green Valley School Group"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`${idPrefix}-email`}>Billing Contact Email</Label>
            <Input
              id={`${idPrefix}-email`}
              type="email"
              placeholder="billing@organization.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`${idPrefix}-phone`}>Billing Contact Phone</Label>
            <Input
              id={`${idPrefix}-phone`}
              type="tel"
              placeholder={config.locale.phonePlaceholder}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor={`${idPrefix}-currency`}>Currency</Label>
            <Input
              id={`${idPrefix}-currency`}
              placeholder="KES"
              maxLength={3}
              value={currency}
              onChange={(e) =>
                setCurrency(e.target.value.toUpperCase().slice(0, 3))
              }
            />
          </Box>

          <Button
            onClick={guardAction(() =>
              onSubmit({
                name,
                billing_contact_email: email,
                billing_contact_phone: phone,
                currency,
              }),
            )}
            sx={{ width: '100%' }}
          >
            {submitLabel}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
