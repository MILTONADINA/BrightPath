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

export interface ProfileData {
  full_name: string;
  email: string;
  phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  emergency_contact_relationship: string;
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

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>Emergency Contact</Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="emergencyName">Contact Name</Label>
              <Input
                id="emergencyName"
                value={profileData.emergency_contact_name}
                onChange={(e) => onChange({ ...profileData, emergency_contact_name: e.target.value })}
                placeholder="Emergency contact name"
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="emergencyPhone">Contact Phone</Label>
              <Input
                id="emergencyPhone"
                type="tel"
                value={profileData.emergency_contact_phone}
                onChange={(e) => onChange({ ...profileData, emergency_contact_phone: e.target.value })}
                placeholder="+254 7XX XXX XXX"
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="emergencyRelationship">Relationship</Label>
              <Input
                id="emergencyRelationship"
                value={profileData.emergency_contact_relationship}
                onChange={(e) => onChange({ ...profileData, emergency_contact_relationship: e.target.value })}
                placeholder="e.g., Spouse, Sibling"
              />
            </Box>
          </Box>
        </Box>

        <Button
          onClick={onSave}
          disabled={isSaving}
          sx={{ width: '100%' }}
        >
          {isSaving ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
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
