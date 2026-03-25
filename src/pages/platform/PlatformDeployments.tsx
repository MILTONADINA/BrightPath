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
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import { useDeployments, Deployment } from "@/hooks/useDeployments";
import { PageHeader } from "@/components/shared/PageHeader";
import CircularProgress from "@mui/material/CircularProgress";
import { ErrorState } from "@/components/shared/ErrorState";
import { formatDistanceToNow } from "date-fns";
import Box from "@mui/material/Box";

const getStatusBadge = (status: Deployment['status']) => {
  switch (status) {
    case 'deployed':
      return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Deployed</Badge>;
    case 'testing':
      return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Testing</Badge>;
    case 'superseded':
      return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>Superseded</Badge>;
    case 'failed':
      return <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Failed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

const getWaveStatusIcon = (status: string) => {
  switch (status) {
    case 'complete':
      return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
    case 'in_progress':
      return <HourglassEmptyIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
    default:
      return <ErrorIcon sx={{ height: 16, width: 16, color: 'text.disabled' }} />;
  }
};

const PlatformDeployments = () => {
  const { data: deployments, isLoading, error } = useDeployments();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader 
        title="Deployments & Releases" 
        description="Monitor current version, rollout waves, and release notes" 
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button>
          <RocketLaunchIcon sx={{ mr: 1, height: 16, width: 16 }} />
          New Deployment
        </Button>
      </Box>

      {/* Current Deployment */}
      {currentDeployment && (
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccountTreeIcon sx={{ height: 20, width: 20 }} />
                  Current Version
                </CardTitle>
                <CardDescription>
                  Deployed {formatDistanceToNow(new Date(currentDeployment.deployed_at), { addSuffix: true })}
                </CardDescription>
              </div>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Badge sx={{ fontSize: '1.125rem', px: 1.5, py: 0.5 }}>{currentDeployment.version}</Badge>
                {getStatusBadge(currentDeployment.status)}
              </Box>
            </Box>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {currentDeployment.waves.map((wave, idx) => (
              <Box key={idx} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {getWaveStatusIcon(wave.status)}
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{wave.name}</Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ width: '128px', height: '8px', bgcolor: 'grey.200', borderRadius: '9999px', overflow: 'hidden' }}>
                    <Box
                      className={`h-full ${wave.progress === 100 ? 'bg-green-500' : 'bg-blue-500'}`}
                      style={{ width: `${wave.progress}%` }}
                    />
                  </Box>
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', width: 48 }}>{wave.progress}%</Box>
                </Box>
              </Box>
            ))}
            <Box sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{currentDeployment.release_notes}</Box>
            </Box>
            <Button variant="outline" sx={{ width: '100%' }}>
              <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
              View Release Notes
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Previous/Other Deployments */}
      {previousDeployments.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Other Deployments</Box>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
            {previousDeployments.map((deployment) => (
              <Card key={deployment.id}>
                <CardHeader sx={{ pb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                      <AccountTreeIcon sx={{ height: 16, width: 16 }} />
                      v{deployment.version}
                    </CardTitle>
                    {getStatusBadge(deployment.status)}
                  </Box>
                  <CardDescription>
                    {deployment.environment} • {formatDistanceToNow(new Date(deployment.deployed_at), { addSuffix: true })}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{deployment.release_notes}</Box>
                </CardContent>
              </Card>
            ))}
          </Box>
        </Box>
      )}

      {allDeployments.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <RocketLaunchIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No deployments found</p>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default PlatformDeployments;
