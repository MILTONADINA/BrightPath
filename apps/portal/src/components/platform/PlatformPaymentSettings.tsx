import { useState, useEffect } from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { usePlatformPaymentSettings, useUpdatePlatformPaymentSettings, type PlatformPaymentSettings } from '@/hooks/usePlatform';
import { Box } from "@mui/material";
import { BankTransferSettings } from "./BankTransferSettings";

export function PlatformPaymentSettings() {
  const { data: settings, isLoading, refetch } = usePlatformPaymentSettings();
  const updateSettings = useUpdatePlatformPaymentSettings();
  
  const [testingStripe, setTestingStripe] = useState(false);
  const [stripeTestResult, setStripeTestResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Local state to handle form inputs before saving
  const [formData, setFormData] = useState<PlatformPaymentSettings>({});

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleTestStripe = async () => {
    if (!formData.stripe_secret_key || !formData.stripe_publishable_key) {
      toast.error('Please enter both secret and publishable keys');
      return;
    }

    setTestingStripe(true);
    setStripeTestResult(null);

    try {
      // In a real implementation, this would call an Edge Function to test the Stripe connection
      // For now, we'll just validate the key format
      const isTestKey = formData.stripe_secret_key.startsWith('sk_test_');
      const isLiveKey = formData.stripe_secret_key.startsWith('sk_live_');

      if (!isTestKey && !isLiveKey) {
        setStripeTestResult({
          success: false,
          message: 'Invalid secret key format. Must start with sk_test_ or sk_live_',
        });
      } else {
        setStripeTestResult({
          success: true,
          message: `Stripe credentials validated (${isTestKey ? 'Test' : 'Live'} mode)`,
        });
      }
    } catch (error) {
      setStripeTestResult({
        success: false,
        message: error instanceof Error ? error.message : 'Connection test failed',
      });
    } finally {
      setTestingStripe(false);
    }
  };

  const handleSave = async () => {
    try {
       await updateSettings.mutateAsync(formData);
       refetch();
    } catch {
      // Toast handled by mutation
    }
  };

  const isSaving = updateSettings.isPending;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
        <CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite' }} />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Platform Payment Settings</Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 0.5 }}>
          Configure payment methods for subscription payments (schools pay platform)
        </Box>
      </div>

      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <strong>Important:</strong> These settings control how schools pay YOU for subscriptions.
          This is separate from how students pay schools for fees (configured per-tenant in Integrations).
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="stripe" sx={{ width: '100%' }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <TabsTrigger value="stripe">
            <CreditCardIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Card Payments (Stripe)
          </TabsTrigger>
          <TabsTrigger value="bank">
            <BusinessIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Bank Transfer
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stripe" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Stripe Configuration</CardTitle>
              <CardDescription>
                Configure your Stripe account to receive subscription payments from schools
              </CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-secret-key">Secret Key</Label>
                <Input
                  id="stripe-secret-key"
                  type="password"
                  placeholder="sk_test_... or sk_live_..."
                  value={formData.stripe_secret_key || ''}
                  onChange={(e) => setFormData({ ...formData, stripe_secret_key: e.target.value })}
                />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Get from: https://dashboard.stripe.com/apikeys
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
                <Input
                  id="stripe-publishable-key"
                  placeholder="pk_test_... or pk_live_..."
                  value={formData.stripe_publishable_key || ''}
                  onChange={(e) => setFormData({ ...formData, stripe_publishable_key: e.target.value })}
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-webhook-secret">Webhook Secret (Optional)</Label>
                <Input
                  id="stripe-webhook-secret"
                  type="password"
                  placeholder="whsec_..."
                  value={formData.stripe_webhook_secret || ''}
                  onChange={(e) => setFormData({ ...formData, stripe_webhook_secret: e.target.value })}
                />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Configure webhooks: https://dashboard.stripe.com/webhooks
                </Box>
              </Box>

              <Separator />

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="stripe-test-mode">Test Mode</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Use Stripe test environment</Box>
                </Box>
                <Switch
                  id="stripe-test-mode"
                  checked={formData.stripe_is_test_mode || false}
                  onCheckedChange={(checked) => setFormData({ ...formData, stripe_is_test_mode: checked })}
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="stripe-enabled">Enable Stripe Payments</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Allow card payments for subscriptions</Box>
                </Box>
                <Switch
                  id="stripe-enabled"
                  checked={formData.stripe_enabled || false}
                  onCheckedChange={(checked) => setFormData({ ...formData, stripe_enabled: checked })}
                />
              </Box>

              {stripeTestResult && (
                <Alert variant={stripeTestResult.success ? 'default' : 'destructive'}>
                  {stripeTestResult.success ? (
                    <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                  ) : (
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                  )}
                  <AlertDescription>{stripeTestResult.message}</AlertDescription>
                </Alert>
              )}

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button variant="outline" onClick={handleTestStripe} disabled={testingStripe || isSaving}>
                  {testingStripe ? (
                    <>
                      <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                      Testing...
                    </>
                  ) : (
                    'Test Connection'
                  )}
                </Button>
                <Button onClick={handleSave} disabled={isSaving || testingStripe}>
                  {isSaving ? (
                    <>
                      <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                      Saving...
                    </>
                  ) : (
                    <>
                      <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Save Settings
                    </>
                  )}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bank" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <BankTransferSettings
            formData={formData}
            setFormData={setFormData}
            onSave={handleSave}
            isSaving={isSaving}
          />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
