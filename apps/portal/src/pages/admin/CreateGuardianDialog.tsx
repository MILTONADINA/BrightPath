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
}

export function CreateGuardianDialog({
  open,
  onOpenChange,
  guardian,
  onGuardianChange,
  onSubmit,
  isPending,
}: CreateGuardianDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Guardian</DialogTitle>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Title</Label>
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="first_name">First Name</Label>
              <Input
                id="first_name"
                value={guardian.first_name}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, first_name: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="last_name">Last Name</Label>
              <Input
                id="last_name"
                value={guardian.last_name}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, last_name: e.target.value })
                }
              />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">Phone (Primary)</Label>
              <Input
                id="phone"
                value={guardian.phone_primary}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, phone_primary: e.target.value })
                }
                placeholder="e.g., +254 7XX XXX XXX"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={guardian.email || ""}
                onChange={(e) =>
                  onGuardianChange({ ...guardian, email: e.target.value })
                }
              />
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
            disabled={
              !guardian.first_name ||
              !guardian.last_name ||
              !guardian.phone_primary ||
              isPending
            }
          >
            {isPending ? "Adding..." : "Add Guardian"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
