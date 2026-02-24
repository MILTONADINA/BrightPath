/**
 * PlatformDeployments - Deployment & Release Management
 * Platform admin interface to monitor releases and rollout waves
 */
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DescriptionIcon from "@mui/icons-material/Description";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Rocket, GitBranch } from "lucide-react";
import { useDeployments, Deployment } from "@/hooks/useDeployments";
import { PageHeader } from "@/components/shared/PageHeader";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatDistanceToNow } from "date-fns";

const getStatusBadge = (status: Deployment['status']) => {
  switch (status) {
    case 'deployed':
      return <Badge className="bg-green-100 text-green-800">Deployed</Badge>;
    case 'testing':
      return <Badge className="bg-yellow-100 text-yellow-800">Testing</Badge>;
    case 'superseded':
      return <Badge className="bg-gray-100 text-gray-800">Superseded</Badge>;
    case 'failed':
      return <Badge className="bg-red-100 text-red-800">Failed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const getWaveStatusIcon = (status: string) => {
  switch (status) {
    case 'complete':
      return <CheckCircleIcon className="h-4 w-4 text-green-500" />;
    case 'in_progress':
      return <HourglassEmptyIcon className="h-4 w-4 text-yellow-500" />;
    default:
      return <ErrorIcon className="h-4 w-4 text-gray-400" />;
  }
};

const PlatformDeployments = () => {
  const { data: deployments, isLoading, error } = useDeployments();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load deployments"
        message="Please try again or contact support."
      />
    );
  }

  const allDeployments = deployments || [];
  const currentDeployment = allDeployments.find(d => d.status === 'deployed');
  const previousDeployments = allDeployments.filter(d => d.status !== 'deployed');

  return (
    <div className="space-y-6">
      <PageHeader 
        title="Deployments & Releases" 
        description="Monitor current version, rollout waves, and release notes" 
      />

      <div className="flex justify-end">
        <Button>
          <Rocket className="mr-2 h-4 w-4" />
          New Deployment
        </Button>
      </div>

      {/* Current Deployment */}
      {currentDeployment && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <GitBranch className="h-5 w-5" />
                  Current Version
                </CardTitle>
                <CardDescription>
                  Deployed {formatDistanceToNow(new Date(currentDeployment.deployed_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="text-lg px-3 py-1">{currentDeployment.version}</Badge>
                {getStatusBadge(currentDeployment.status)}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {currentDeployment.waves.map((wave, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getWaveStatusIcon(wave.status)}
                  <span className="text-sm">{wave.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <div 
                      className={`h-full ${wave.progress === 100 ? 'bg-green-500' : 'bg-blue-500'}`}
                      style={{ width: `${wave.progress}%` }}
                    />
                  </div>
                  <span className="text-sm text-muted-foreground w-12">{wave.progress}%</span>
                </div>
              </div>
            ))}
            <div className="pt-2 border-t">
              <p className="text-sm text-muted-foreground">{currentDeployment.release_notes}</p>
            </div>
            <Button variant="outline" className="w-full">
              <DescriptionIcon className="mr-2 h-4 w-4" />
              View Release Notes
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Previous/Other Deployments */}
      {previousDeployments.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Other Deployments</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {previousDeployments.map((deployment) => (
              <Card key={deployment.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <GitBranch className="h-4 w-4" />
                      v{deployment.version}
                    </CardTitle>
                    {getStatusBadge(deployment.status)}
                  </div>
                  <CardDescription>
                    {deployment.environment} • {formatDistanceToNow(new Date(deployment.deployed_at), { addSuffix: true })}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{deployment.release_notes}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {allDeployments.length === 0 && (
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <Rocket className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No deployments found</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PlatformDeployments;
