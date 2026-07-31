import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Box } from "@mui/material";

interface StaffFormData {
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}

interface StaffPersonalInfoSectionProps {
  formData: StaffFormData;
  onChange: (patch: Partial<StaffFormData>) => void;
  mode?: "create" | "edit";
}

export function StaffPersonalInfoSection({ formData, onChange, mode = "create" }: StaffPersonalInfoSectionProps) {
  return (
    <>
      {/* Personal Information */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Personal Information</Box>
        {mode === "create" && (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="full_name">Full Name *</Label>
              <Input
                id="full_name"
                value={formData.full_name}
                onChange={(e) => onChange({ full_name: e.target.value })}
                required
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => onChange({ email: e.target.value })}
                required
              />
            </Box>
          </Box>
        )}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={formData.phone}
              onChange={(e) => onChange({ phone: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="date_of_birth">Date of Birth</Label>
            <Input
              id="date_of_birth"
              type="date"
              value={formData.date_of_birth}
              onChange={(e) => onChange({ date_of_birth: e.target.value })}
            />
          </Box>
        </Box>
        {mode === "edit" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              value={formData.address}
              onChange={(e) => onChange({ address: e.target.value })}
            />
          </Box>
        )}
      </Box>

      {mode === "edit" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Emergency Contact</Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="emergency_contact_name">Contact Name</Label>
              <Input
                id="emergency_contact_name"
                value={formData.emergency_contact_name}
                onChange={(e) => onChange({ emergency_contact_name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="emergency_contact_phone">Contact Phone</Label>
              <Input
                id="emergency_contact_phone"
                value={formData.emergency_contact_phone}
                onChange={(e) => onChange({ emergency_contact_phone: e.target.value })}
              />
            </Box>
          </Box>
        </Box>
      )}
    </>
  );
}
