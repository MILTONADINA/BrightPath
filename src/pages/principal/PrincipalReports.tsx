import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import { Button } from "@/components/ui/button";

const PrincipalReports = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Reports & Insights</h1>
          <p className="text-muted-foreground">
            School-level academic and engagement reports
          </p>
        </div>
        <Button>
          <DownloadIcon className="mr-2 h-4 w-4" />
          Export Report
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Academic Performance
            </CardTitle>
            <CardDescription>Grade distributions and trends</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View school-wide academic performance metrics
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Attendance Reports
            </CardTitle>
            <CardDescription>Presence and absence analysis</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Monitor attendance trends and at-risk indicators
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PrincipalReports;
