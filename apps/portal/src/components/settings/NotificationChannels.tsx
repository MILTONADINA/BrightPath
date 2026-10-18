import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import ChatIcon from '@mui/icons-material/Chat';
import MailIcon from '@mui/icons-material/Mail';
import NotificationsIcon from '@mui/icons-material/Notifications';
import PhoneIcon from '@mui/icons-material/Phone';
import SaveIcon from '@mui/icons-material/Save';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/useToast';
import { Badge } from '@/components/ui/badge';
import {
  fetchSmsSettings,
  upsertSmsSettings,
  fetchWhatsappSettings,
  upsertWhatsappSettings,
  EMAIL_INTEGRATION_AVAILABLE,
} from '@/lib/api/settings';
import { ErrorState } from '@/components/shared/ErrorState';

// No backend route exists for in-app push channel config (only sms/mpesa/whatsapp
// are exposed). Gate it behind a flag like email instead of faking a save.
const PUSH_INTEGRATION_AVAILABLE = false;

export function NotificationChannels() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const smsQuery = useQuery({ queryKey: ['sms-settings'], queryFn: fetchSmsSettings });
  const whatsappQuery = useQuery({
    queryKey: ['whatsapp-settings'],
    queryFn: fetchWhatsappSettings,
  });
  const smsSettings = smsQuery.data;
  const whatsappSettings = whatsappQuery.data;
  const channelsLoaded = smsSettings !== undefined && whatsappSettings !== undefined;
  const channelsError = smsQuery.error ?? whatsappQuery.error;

  // Secrets are never returned by the GET; the input is preserve-on-empty so a
  // blank key on save does not wipe the stored credential.
  const [smsProvider, setSmsProvider] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappApiKey, setWhatsappApiKey] = useState('');
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);

  useEffect(() => {
    if (smsSettings) {
      setSmsProvider(smsSettings.provider || '');
      setSmsEnabled(smsSettings.is_active ?? false);
    }
  }, [smsSettings]);

  useEffect(() => {
    if (whatsappSettings) {
      setWhatsappPhone(whatsappSettings.phone_number_id || '');
      setWhatsappEnabled(whatsappSettings.is_active ?? false);
    }
  }, [whatsappSettings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!channelsLoaded) throw new Error('Channel settings must load before saving');
      await Promise.all([
        upsertSmsSettings({
          provider: smsProvider || 'africas_talking',
          ...(smsApiKey ? { api_key: smsApiKey } : {}),
          is_active: smsEnabled,
        }),
        upsertWhatsappSettings({
          ...(whatsappPhone ? { phone_number_id: whatsappPhone } : {}),
          ...(whatsappApiKey ? { api_key: whatsappApiKey } : {}),
          is_active: whatsappEnabled,
        }),
      ]);
    },
    onSuccess: async () => {
      setSmsApiKey('');
      setWhatsappApiKey('');
      await queryClient.invalidateQueries({ queryKey: ['sms-settings'] });
      await queryClient.invalidateQueries({ queryKey: ['whatsapp-settings'] });
      toast({
        title: 'Settings saved',
        description: 'SMS and WhatsApp channel settings have been updated',
      });
    },
    onError: (error: Error) => {
      toast({ title: 'Save failed', description: error.message, variant: 'destructive' });
    },
  });

  const smsConfigured = smsSettings?.is_configured ?? false;
  const whatsappConfigured = whatsappSettings?.is_configured ?? false;

  if (channelsError) {
    return (
      <ErrorState
        error={channelsError}
        title="Notification channel settings unavailable"
        retry={() => {
          void smsQuery.refetch();
          void whatsappQuery.refetch();
        }}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MailIcon sx={{ height: 20, width: 20 }} />
              <CardTitle>Email Notifications</CardTitle>
            </Box>
            <Badge variant="secondary">Coming Soon</Badge>
          </Box>
          <CardDescription>Send notifications via email to students and parents</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box
            component="p"
            sx={{ color: 'text.secondary', fontSize: '0.875rem', m: 0 }}
            data-testid="email-unavailable"
          >
            {EMAIL_INTEGRATION_AVAILABLE
              ? 'Email channel configuration is available.'
              : 'Email channel configuration is not yet available. This integration will be enabled in a future release.'}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChatIcon sx={{ height: 20, width: 20 }} />
              <CardTitle>SMS Notifications</CardTitle>
            </Box>
            <Badge variant={smsConfigured ? 'default' : 'secondary'}>
              {smsConfigured ? 'Configured' : 'Not Configured'}
            </Badge>
          </Box>
          <CardDescription>Send SMS notifications using Africa's Talking or Twilio</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="sms-enabled">Enable SMS Notifications</Label>
            <Switch id="sms-enabled" checked={smsEnabled} onCheckedChange={setSmsEnabled} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="sms-provider">SMS Provider</Label>
            <Input
              id="sms-provider"
              placeholder="e.g., africas_talking, twilio"
              value={smsProvider}
              onChange={(e) => setSmsProvider(e.target.value)}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="sms-api-key">API Key {smsConfigured ? '(saved)' : ''}</Label>
            <Input
              id="sms-api-key"
              type="password"
              placeholder={
                smsConfigured ? '•••••••• (leave blank to keep)' : 'Enter your SMS provider API key'
              }
              value={smsApiKey}
              onChange={(e) => setSmsApiKey(e.target.value)}
            />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PhoneIcon sx={{ height: 20, width: 20 }} />
              <CardTitle>WhatsApp Notifications</CardTitle>
            </Box>
            <Badge variant={whatsappConfigured ? 'default' : 'secondary'}>
              {whatsappConfigured ? 'Configured' : 'Not Configured'}
            </Badge>
          </Box>
          <CardDescription>Send WhatsApp messages via WhatsApp Business API</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="whatsapp-enabled">Enable WhatsApp Notifications</Label>
            <Switch
              id="whatsapp-enabled"
              checked={whatsappEnabled}
              onCheckedChange={setWhatsappEnabled}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="whatsapp-phone">Business Phone Number ID</Label>
            <Input
              id="whatsapp-phone"
              placeholder="Phone number ID from Meta"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="whatsapp-api-key">API Key {whatsappConfigured ? '(saved)' : ''}</Label>
            <Input
              id="whatsapp-api-key"
              type="password"
              placeholder={
                whatsappConfigured
                  ? '•••••••• (leave blank to keep)'
                  : 'Enter your WhatsApp Business API key'
              }
              value={whatsappApiKey}
              onChange={(e) => setWhatsappApiKey(e.target.value)}
            />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <NotificationsIcon sx={{ height: 20, width: 20 }} />
              <CardTitle>Push Notifications</CardTitle>
            </Box>
            <Badge variant="secondary">Coming Soon</Badge>
          </Box>
          <CardDescription>Send in-app push notifications to users</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box
            component="p"
            sx={{ color: 'text.secondary', fontSize: '0.875rem', m: 0 }}
            data-testid="push-unavailable"
          >
            {PUSH_INTEGRATION_AVAILABLE
              ? 'Push channel configuration is available.'
              : 'Push channel configuration is not yet available. This integration will be enabled in a future release.'}
          </Box>
        </CardContent>
      </Card>

      <Button
        onClick={() => saveMutation.mutate()}
        disabled={
          saveMutation.isPending || smsQuery.isLoading || whatsappQuery.isLoading || !channelsLoaded
        }
        sx={{ width: '100%' }}
        size="lg"
      >
        <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
        {saveMutation.isPending ? 'Saving...' : 'Save Channel Settings'}
      </Button>
    </Box>
  );
}
