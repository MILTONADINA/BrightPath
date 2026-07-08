/**
 * Contact information card for ParentProfile page
 */
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PersonIcon from "@mui/icons-material/Person";
import PhoneIcon from "@mui/icons-material/Phone";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";

// Only full_name/phone are persisted by PATCH /users/me/profile (the profiles
// table has no emergency-contact columns). Emergency-contact inputs were
// removed: they saved nothing yet showed a success toast (silent data loss).
export interface ProfileData {
  full_name: string;
  email: string;
  phone: string;
}

interface ProfileContactCardProps {
  profileData: ProfileData;
  onChange: (data: ProfileData) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function ProfileContactCard({ profileData, onChange, onSave, isSaving }: ProfileContactCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PersonIcon sx={{ height: 20, width: 20 }} />
          Contact Information
        </CardTitle>
        <CardDescription>Keep your details up to date</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="fullName">Full Name</Label>
          <Input
            id="fullName"
            value={profileData.full_name}
            onChange={(e) => onChange({ ...profileData, full_name: e.target.value })}
            placeholder="Enter your full name"
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="email">Email Address</Label>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              id="email"
              type="email"
              value={profileData.email}
              disabled
              sx={{ bgcolor: 'grey.100' }}
            />
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Contact support to change your email address
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="phone">Phone Number</Label>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PhoneIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              id="phone"
              type="tel"
              value={profileData.phone}
              onChange={(e) => onChange({ ...profileData, phone: e.target.value })}
              placeholder="+254 7XX XXX XXX"
            />
          </Box>
        </Box>

        <Button
          onClick={onSave}
          disabled={isSaving}
          sx={{ width: '100%' }}
        >
          {isSaving ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Saving...
            </>
          ) : (
            <>
              <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Save Contact Information
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
