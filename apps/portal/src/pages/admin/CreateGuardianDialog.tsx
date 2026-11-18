import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { CreateGuardianInput } from "@/hooks/useGuardians";
import Box from "@mui/material/Box";
import { autoCompleteFor, requiredLabel } from "@/lib/ux/ux-contracts";
import { PersonNameFields } from "@/components/ux/PersonNameFields";
import { FormErrorSummary } from "@/components/ux/FormErrorSummary";
import { hasOneNamePart } from "@/components/ux/ux-person-name";
import { UX_FORM_COPY, type UxFormErrorView } from "@/components/ux/ux-form-errors";

const titleOptions = ["Mr", "Mrs", "Ms", "Dr", "Prof", "Rev"];
const contactMethods = [
  { value: "sms", label: "SMS" },
  { value: "email", label: "Email" },
  { value: "phone_call", label: "Phone Call" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "in_app", label: "In-App" },
];

interface CreateGuardianDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  guardian: CreateGuardianInput;
  onGuardianChange: (guardian: CreateGuardianInput) => void;
  onSubmit: () => void;
  isPending: boolean;
  /** FR-009/FR-011: the last rejection, mapped by describeFormError; entries are never cleared. */
  errorView?: UxFormErrorView | null;
  /** True after a submit attempt with no name part (FR-016: one part is enough). */
  nameMissing?: boolean;
}

export function CreateGuardianDialog({
  open,
  onOpenChange,
  guardian,
  onGuardianChange,
  onSubmit,
  isPending,
  errorView = null,
  nameMissing = false,
}: CreateGuardianDialogProps) {
  const fieldErrors = errorView?.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Guardian</DialogTitle>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="p" sx={{ m: 0, fontSize: '0.875rem' }}>{UX_FORM_COPY.requiredLegend}</Box>
          <FormErrorSummary view={errorView ?? null} />
          <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2, maxWidth: 200 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Title (optional)</Label>
              <Select
                value={guardian.title || ""}
                onValueChange={(value) =>
                  onGuardianChange({ ...guardian, title: value as CreateGuardianInput["title"] })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  {titleOptions.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <PersonNameFields
            idPrefix="guardian"
            given={guardian.first_name}
            family={guardian.last_name}
            onGivenChange={(v) => onGuardianChange({ ...guardian, first_name: v })}
            onFamilyChange={(v) => onGuardianChange({ ...guardian, last_name: v })}
            errors={fieldErrors}
            missingNameText={nameMissing ? UX_FORM_COPY.oneNamePartRequired : null}
          />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">{requiredLabel("Phone (Primary)", true)}</Label>
              <Input
                id="phone"
                autoComplete={autoCompleteFor("phone")}
                aria-invalid={Boolean(fieldErrors.phone_primary)}
                aria-describedby={fieldErrors.phone_primary ? "phone-error" : undefined}
                value={guardian.phone_primary}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, phone_primary: e.target.value })
                }
                placeholder="e.g., +254 7XX XXX XXX"
              />
              {fieldErrors.phone_primary ? <Box component="p" id="phone-error" role="alert" sx={{ m: 0, fontSize: '0.875rem' }}>{fieldErrors.phone_primary}</Box> : null}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Guardian email (optional)</Label>
              <Input
                id="email"
                type="email"
                autoComplete={autoCompleteFor("guardian_email")}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? "email-error" : undefined}
                value={guardian.email || ""}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, email: e.target.value })
                }
              />
              {fieldErrors.email ? <Box component="p" id="email-error" role="alert" sx={{ m: 0, fontSize: '0.875rem' }}>{fieldErrors.email}</Box> : null}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="contact_method">Preferred Contact Method</Label>
            <Select
              value={guardian.preferred_contact_method || "sms"}
              onValueChange={(value) =>
                onGuardianChange({
                  ...guardian,
                  preferred_contact_method: value as CreateGuardianInput["preferred_contact_method"],
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {contactMethods.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={!hasOneNamePart(guardian.first_name, guardian.last_name) || !guardian.phone_primary || isPending}
          >
            {isPending ? "Adding..." : "Add Guardian"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
