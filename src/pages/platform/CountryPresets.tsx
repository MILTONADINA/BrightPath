import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import PublicIcon from "@mui/icons-material/Public";
import { Button } from "@/components/ui/button";

const CountryPresets = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Country Presets & System Settings</h1>
          <p className="text-muted-foreground">
            Manage currencies, grading scales, locale packs, and compliance toggles
          </p>
        </div>
        <Button>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Preset
        </Button>
      </div>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <PublicIcon className="h-5 w-5" />
                  Kenya
                </CardTitle>
                <CardDescription>KES • KCSE Grading • EAC Compliance</CardDescription>
              </div>
              <Button size="sm" variant="outline">
                <EditIcon className="mr-2 h-4 w-4" />
                Edit
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Currency</p>
                <p className="font-semibold">KES (Kenyan Shilling)</p>
              </div>
              <div>
                <p className="text-muted-foreground">Grading Scale</p>
                <p className="font-semibold">A-E (KCSE)</p>
              </div>
              <div>
                <p className="text-muted-foreground">Languages</p>
                <p className="font-semibold">EN, SW</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CountryPresets;
