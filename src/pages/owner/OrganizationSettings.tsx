import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import SaveIcon from "@mui/icons-material/Save";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

const OrganizationSettings = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Organization Settings</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage branding, contact details, and regulatory info
          </Box>
        </div>
        <Button>
          <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Save Changes
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ApartmentIcon sx={{ height: 20, width: 20 }} />
              Organization Profile
            </CardTitle>
            <CardDescription>Branding and contact information</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Update organization name, logo, and primary contact details
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <SecurityIcon sx={{ height: 20, width: 20 }} />
              Regulatory Information
            </CardTitle>
            <CardDescription>Compliance and legal details</CardDescription>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Manage regulatory information and compliance documentation
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default OrganizationSettings;
