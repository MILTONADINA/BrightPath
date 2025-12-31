import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const PlatformDeployments = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Deployments & Releases</h1>
          <p className="text-muted-foreground">
            Monitor current version, rollout waves, and release notes
          </p>
        </div>
        <Button>
          <Rocket className="mr-2 h-4 w-4" />
          New Deployment
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <GitBranch className="h-5 w-5" />
                Current Version
              </CardTitle>
              <CardDescription>Production release</CardDescription>
            </div>
            <Badge>v2.8.4</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm">Wave 1 (Beta Group)</span>
            <Badge variant="outline">100% Complete</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Wave 2 (Early Adopters)</span>
            <Badge variant="outline">75% Complete</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Wave 3 (General Release)</span>
            <Badge variant="outline">Scheduled</Badge>
          </div>
          <Button variant="outline" className="w-full">
            <DescriptionIcon className="mr-2 h-4 w-4" />
            View Release Notes
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default PlatformDeployments;
