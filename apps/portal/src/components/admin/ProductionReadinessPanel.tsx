import { useState } from 'react';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CircularProgress from '@mui/material/CircularProgress';
import DownloadIcon from '@mui/icons-material/Download';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SettingsIcon from '@mui/icons-material/Settings';
import WarningIcon from '@mui/icons-material/Warning';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { validator, ValidationResult } from '@/lib/productionValidation';
import { useToast } from '@/hooks/useToast';
import { DeploymentReadinessPanel } from './DeploymentReadinessPanel';
import { getErrorMessage } from '@/lib/error-utils';
import { downloadBlob } from '@/lib/utils/download';
import RocketLaunchIcon from '@mui/icons-material/RocketLaunch';
import { Box } from '@mui/material';

export function ProductionReadinessPanel() {
  return (
    <Tabs defaultValue="overview" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <TabsList>
        <TabsTrigger value="overview">
          <SettingsIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Quick Check
        </TabsTrigger>
        <TabsTrigger value="deployment">
          <RocketLaunchIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Deployment Testing
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview">
        <QuickValidationPanel />
      </TabsContent>

      <TabsContent value="deployment">
        <DeploymentReadinessPanel />
      </TabsContent>
    </Tabs>
  );
}

function QuickValidationPanel() {
  const [results, setResults] = useState<ValidationResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const { toast } = useToast();

  const runValidation = async () => {
    setIsRunning(true);
    try {
      const validationResults = await validator.runAllChecks();
      setResults(validationResults);

      const failed = validationResults.filter((r) => r.status === 'fail').length;

      toast({
        title: failed === 0 ? 'Validation Complete' : 'Issues Found',
        description:
          failed === 0
            ? 'System is ready for production'
            : `${failed} critical issues need attention`,
        variant: failed === 0 ? 'default' : 'destructive',
      });
    } catch (error: unknown) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Validation failed:', error);
      });
      toast({
        title: 'Validation Failed',
        description: getErrorMessage(error),
        variant: 'destructive',
      });
    } finally {
      setIsRunning(false);
    }
  };

  const downloadReport = () => {
    const report = validator.generateReport();
    const blob = new Blob([report], { type: 'text/markdown' });
    downloadBlob(blob, `production-readiness-${new Date().toISOString().split('T')[0]}.md`);
  };

  const getStatusIcon = (status: ValidationResult['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />;
      case 'warning':
        return <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
      case 'fail':
        return <CancelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />;
    }
  };

  const getStatusBadge = (status: ValidationResult['status']) => {
    const variants: Record<string, 'default' | 'secondary' | 'destructive'> = {
      pass: 'default',
      warning: 'secondary',
      fail: 'destructive',
    };

    return (
      <Badge variant={variants[status]} sx={{ ml: 1 }}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const passed = results.filter((r) => r.status === 'pass').length;
  const warnings = results.filter((r) => r.status === 'warning').length;
  const failed = results.filter((r) => r.status === 'fail').length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Production Readiness Validation</CardTitle>
        <CardDescription>
          Run comprehensive checks to ensure system is ready for production deployment
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={runValidation} disabled={isRunning} sx={{ flex: 1 }}>
            {isRunning ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Running Validation...
              </>
            ) : (
              <>
                <PlayArrowIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Run Validation
              </>
            )}
          </Button>

          {results.length > 0 && (
            <Button onClick={downloadReport} variant="outline">
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download Report
            </Button>
          )}
        </Box>

        {results.length > 0 && (
          <>
            <Alert>
              <AlertDescription>
                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    Overall Status:{' '}
                    {failed === 0
                      ? warnings === 0
                        ? '✅ READY'
                        : '⚠️ READY WITH WARNINGS'
                      : '❌ NOT READY'}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 2, fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'success.main' }}>
                      ✅ {passed}
                    </Box>
                    <Box component="span" sx={{ color: 'warning.main' }}>
                      ⚠️ {warnings}
                    </Box>
                    <Box component="span" sx={{ color: 'error.main' }}>
                      ❌ {failed}
                    </Box>
                  </Box>
                </Box>
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {results.map((result) => (
                <Card key={result.category}>
                  <CardHeader sx={{ pb: 1.5 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {getStatusIcon(result.status)}
                        <CardTitle sx={{ fontSize: '1rem' }}>{result.category}</CardTitle>
                        {getStatusBadge(result.status)}
                      </Box>
                    </Box>
                  </CardHeader>
                  <CardContent sx={{ pb: 1.5 }}>
                    <Box
                      component="p"
                      sx={{
                        fontSize: '0.875rem',
                        color: 'text.secondary',
                        mb: 1,
                      }}
                    >
                      {result.message}
                    </Box>
                    {!!result.details && (
                      <Box component="details" sx={{ fontSize: '0.75rem' }}>
                        <Box
                          component="summary"
                          sx={{ cursor: 'pointer', color: 'text.secondary' }}
                        >
                          View details
                        </Box>
                        <Box
                          component="pre"
                          sx={{
                            mt: 1,
                            p: 1,
                            bgcolor: 'grey.100',
                            borderRadius: 1,
                            overflowX: 'auto',
                          }}
                        >
                          {
                            (() => {
                              try {
                                return typeof result.details === 'string'
                                  ? result.details
                                  : JSON.stringify(result.details, null, 2);
                              } catch {
                                return 'Details unavailable';
                              }
                            })() as string
                          }
                        </Box>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              ))}
            </Box>
          </>
        )}

        {results.length === 0 && !isRunning && (
          <Alert>
            <AlertDescription>
              Click "Run Validation" to check production readiness. This will verify:
              <Box
                component="ul"
                sx={{
                  listStyleType: 'disc',
                  listStylePosition: 'inside',
                  mt: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.5,
                }}
              >
                <li>Database connectivity</li>
                <li>RLS policies</li>
                <li>Data integrity</li>
                <li>Query performance</li>
                <li>Security settings</li>
                <li>Integration configuration</li>
                <li>Authentication setup</li>
                <li>Environment configuration</li>
                <li>Error handling</li>
                <li>Accessibility</li>
                <li>Responsive design</li>
              </Box>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
