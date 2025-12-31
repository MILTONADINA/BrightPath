import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import SaveIcon from "@mui/icons-material/Save";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import { Button } from "@/components/ui/button";

const OrganizationSettings = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Organization Settings</h1>
          <p className="text-muted-foreground">
            Manage branding, contact details, and regulatory info
          </p>
        </div>
        <Button>
          <SaveIcon className="mr-2 h-4 w-4" />
          Save Changes
        </Button>
      </div>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ApartmentIcon className="h-5 w-5" />
              Organization Profile
            </CardTitle>
            <CardDescription>Branding and contact information</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Update organization name, logo, and primary contact details
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SecurityIcon className="h-5 w-5" />
              Regulatory Information
            </CardTitle>
            <CardDescription>Compliance and legal details</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Manage regulatory information and compliance documentation
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default OrganizationSettings;
