import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ApartmentIcon from "@mui/icons-material/Apartment";
import TimelineIcon from "@mui/icons-material/Timeline";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const TenantsDirectory = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Tenants Directory</h1>
        <p className="text-muted-foreground">
          List and search tenants with health badges
        </p>
      </div>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ApartmentIcon className="h-5 w-5" />
                  Kenya Education Network
                </CardTitle>
                <CardDescription>5 schools • Enterprise Plan</CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <TimelineIcon className="h-3 w-3 text-green-600" />
                  Healthy
                </Badge>
                <Button size="sm" variant="outline">
                  <VisibilityIcon className="mr-2 h-4 w-4" />
                  View
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Monthly Usage</p>
                <p className="font-semibold">4,250 students</p>
              </div>
              <div>
                <p className="text-muted-foreground">SMS Volume</p>
                <p className="font-semibold">12,500 messages</p>
              </div>
              <div>
                <p className="text-muted-foreground">Status</p>
                <p className="font-semibold text-green-600">Active</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default TenantsDirectory;
