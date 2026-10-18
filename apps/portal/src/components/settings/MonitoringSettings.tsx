import { useEffect, useState } from 'react';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import TimelineIcon from '@mui/icons-material/Timeline';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { MONITORING_PROVIDERS, type MonitoringProvider } from '@/lib/monitoring';
import { fetchSystemSetting, upsertSystemSetting } from '@/lib/api/settings';
import { getMyProfile } from '@/lib/api/profile';
import { prodConsole } from '@/lib/production-logger';
import { Box } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { ErrorState } from '@/components/shared/ErrorState';

interface MonitoringConfig {
  provider: MonitoringProvider;
  dsn?: string;
  environment: string;
  enablePerformance: boolean;
  enableSession: boolean;
  sampleRate: number;
}

export function MonitoringSettings() {
  const [provider, setProvider] = useState<MonitoringProvider>('none');
  const [dsn, setDsn] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [enablePerformance, setEnablePerformance] = useState(true);
  const [enableSession, setEnableSession] = useState(false);
  const [sampleRate, setSampleRate] = useState('0.1');
  const [isSaving, setIsSaving] = useState(false);
  const configQuery = useQuery({
    queryKey: ['system-setting', 'monitoring_config'],
    queryFn: () => fetchSystemSetting<MonitoringConfig>('monitoring_config'),
  });

  useEffect(() => {
    const saved = configQuery.data;
    if (!saved) return;
    setProvider(saved.provider);
    setDsn(saved.dsn ?? '');
    setEnvironment(saved.environment);
    setEnablePerformance(saved.enablePerformance);
    setEnableSession(saved.enableSession);
    setSampleRate(String(saved.sampleRate));
  }, [configQuery.data]);

  const handleSave = async () => {
    if (!configQuery.isSuccess) {
      toast.error('Monitoring configuration must load successfully before it can be saved');
      return;
    }
    setIsSaving(true);
    try {
      const config = {
        provider,
        dsn: dsn || undefined,
        environment,
        enablePerformance,
        enableSession,
        sampleRate: parseFloat(sampleRate),
      };

      // tenant_id is derived server-side from the caller's JWT; the param is kept
      // only for the call-site signature and is never sent in the body.
      const profile = await getMyProfile();
      await upsertSystemSetting(
        profile.tenant_id ?? '',
        'monitoring_config',
        config as Record<string, unknown>
      );

      toast.success(
        'Monitoring settings saved. Please refresh the app for changes to take effect.'
      );
    } catch (error) {
      prodConsole.error('Error saving monitoring settings:', error);
      toast.error(
        `Failed to save monitoring settings: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const selectedProvider = MONITORING_PROVIDERS.find((p) => p.value === provider);

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <TimelineIcon sx={{ height: 20, width: 20 }} />
          <CardTitle>Error Tracking &amp; Monitoring</CardTitle>
        </Box>
        <CardDescription>
          Configure error tracking and application monitoring. Choose a provider and enter your API
          credentials.
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Monitoring Provider</Label>
          <Select value={provider} onValueChange={(v) => setProvider(v as MonitoringProvider)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONITORING_PROVIDERS.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selectedProvider && 'website' in selectedProvider && (
            <Box
              component="a"
              href={selectedProvider.website}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                fontSize: '0.875rem',
                color: 'text.secondary',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                '&:hover': { color: 'text.primary' },
              }}
            >
              Visit {selectedProvider.label} <OpenInNewIcon sx={{ height: 12, width: 12 }} />
            </Box>
          )}
        </Box>

        {provider !== 'none' && (
          <>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="dsn">DSN / API Key / Client Token</Label>
              <Input
                id="dsn"
                type="password"
                value={dsn}
                onChange={(e) => setDsn(e.target.value)}
                placeholder={
                  provider === 'sentry'
                    ? '***REMOVED***'
                    : provider === 'logrocket'
                      ? 'app-id/project-name'
                      : provider === 'datadog'
                        ? 'application-id:client-token'
                        : 'api-key'
                }
              />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {provider === 'sentry' && 'Find your DSN in Sentry project settings'}
                {provider === 'logrocket' && 'Format: your-app-id/your-project-name'}
                {provider === 'datadog' &&
                  'Format: application-id:client-token (separated by colon)'}
                {provider === 'bugsnag' && 'Your Bugsnag API key'}
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="environment">Environment</Label>
              <Input
                id="environment"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
                placeholder="production"
              />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label>Performance Monitoring</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Track page load times and API performance
                  </Box>
                </Box>
                <Switch checked={enablePerformance} onCheckedChange={setEnablePerformance} />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label>Session Replay</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Record user sessions for debugging (may incur additional costs)
                  </Box>
                </Box>
                <Switch checked={enableSession} onCheckedChange={setEnableSession} />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="sampleRate">Sample Rate (0.0 - 1.0)</Label>
              <Input
                id="sampleRate"
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={sampleRate}
                onChange={(e) => setSampleRate(e.target.value)}
              />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Percentage of events to track (0.1 = 10%, 1.0 = 100%)
              </Box>
            </Box>
          </>
        )}

        {configQuery.error && (
          <ErrorState
            error={configQuery.error}
            title="Monitoring configuration unavailable"
            retry={() => {
              void configQuery.refetch();
            }}
          />
        )}

        <Button onClick={() => { void handleSave(); }} disabled={isSaving || !configQuery.isSuccess}>
          {isSaving ? 'Saving...' : 'Save Monitoring Settings'}
        </Button>

        <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2, fontSize: '0.875rem' }}>
          <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>
            Setup Instructions:
          </Box>
          <Box
            component="ol"
            sx={{
              listStyleType: 'decimal',
              listStylePosition: 'inside',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.5,
              color: 'text.secondary',
            }}
          >
            <Box component="li">Choose your preferred monitoring provider</Box>
            <Box component="li">Sign up for an account at their website</Box>
            <Box component="li">Create a new project and obtain your API credentials</Box>
            <Box component="li">Enter the credentials above and save</Box>
            <Box component="li">Refresh the app to activate monitoring</Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
