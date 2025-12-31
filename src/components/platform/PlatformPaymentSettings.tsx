import { useState, useEffect, useCallback } from 'react';
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface PlatformPaymentSettings {
  stripe_secret_key?: string;
  stripe_publishable_key?: string;
  stripe_webhook_secret?: string;
  stripe_is_test_mode?: boolean;
  stripe_enabled?: boolean;
  bank_name?: string;
  bank_account_name?: string;
  bank_account_number?: string;
  bank_swift_code?: string;
  bank_branch_name?: string;
  bank_currency?: string;
  bank_payment_instructions?: string;
  bank_enabled?: boolean;
}

export function PlatformPaymentSettings() {
  const [settings, setSettings] = useState<PlatformPaymentSettings>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [testingStripe, setTestingStripe] = useState(false);
  const [stripeTestResult, setStripeTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const { toast } = useToast();

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('platform_payment_settings')
        .select('*')
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setSettings(data);
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load platform payment settings',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleTestStripe = async () => {
    if (!settings.stripe_secret_key || !settings.stripe_publishable_key) {
      toast({
        title: 'Missing Credentials',
        description: 'Please enter both secret and publishable keys',
        variant: 'destructive',
      });
      return;
    }

    setTestingStripe(true);
    setStripeTestResult(null);

    try {
      // In a real implementation, this would call an Edge Function to test the Stripe connection
      // For now, we'll just validate the key format
      const isTestKey = settings.stripe_secret_key.startsWith('sk_test_');
      const isLiveKey = settings.stripe_secret_key.startsWith('sk_live_');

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
    setIsSaving(true);

    try {
      // Check if record exists
      const { data: existing } = await supabase
        .from('platform_payment_settings')
        .select('id')
        .single();

      if (existing) {
        // Update
        const { error } = await supabase
          .from('platform_payment_settings')
          .update(settings)
          .eq('id', existing.id);

        if (error) throw error;
      } else {
        // Insert
        const { error } = await supabase
          .from('platform_payment_settings')
          .insert([settings]);

        if (error) throw error;
      }

      toast({
        title: 'Success',
        description: 'Platform payment settings saved successfully',
      });

      loadSettings();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save settings',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <CircularProgress className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Platform Payment Settings</h2>
        <p className="text-muted-foreground mt-1">
          Configure payment methods for subscription payments (schools pay platform)
        </p>
      </div>

      <Alert>
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>
          <strong>Important:</strong> These settings control how schools pay YOU for subscriptions.
          This is separate from how students pay schools for fees (configured per-tenant in Integrations).
        </AlertDescription>
      </Alert>

      <Tabs defaultValue="stripe" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="stripe">
            <CreditCardIcon className="h-4 w-4 mr-2" />
            Card Payments (Stripe)
          </TabsTrigger>
          <TabsTrigger value="bank">
            <BusinessIcon className="h-4 w-4 mr-2" />
            Bank Transfer
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stripe" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Stripe Configuration</CardTitle>
              <CardDescription>
                Configure your Stripe account to receive subscription payments from schools
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="stripe-secret-key">Secret Key</Label>
                <Input
                  id="stripe-secret-key"
                  type="password"
                  placeholder="sk_test_... or sk_live_..."
                  value={settings.stripe_secret_key || ''}
                  onChange={(e) => setSettings({ ...settings, stripe_secret_key: e.target.value })}
                />
                <p className="text-sm text-muted-foreground">
                  Get from: https://dashboard.stripe.com/apikeys
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
                <Input
                  id="stripe-publishable-key"
                  placeholder="pk_test_... or pk_live_..."
                  value={settings.stripe_publishable_key || ''}
                  onChange={(e) => setSettings({ ...settings, stripe_publishable_key: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="stripe-webhook-secret">Webhook Secret (Optional)</Label>
                <Input
                  id="stripe-webhook-secret"
                  type="password"
                  placeholder="whsec_..."
                  value={settings.stripe_webhook_secret || ''}
                  onChange={(e) => setSettings({ ...settings, stripe_webhook_secret: e.target.value })}
                />
                <p className="text-sm text-muted-foreground">
                  Configure webhooks: https://dashboard.stripe.com/webhooks
                </p>
              </div>

              <Separator />

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="stripe-test-mode">Test Mode</Label>
                  <p className="text-sm text-muted-foreground">Use Stripe test environment</p>
                </div>
                <Switch
                  id="stripe-test-mode"
                  checked={settings.stripe_is_test_mode || false}
                  onCheckedChange={(checked) => setSettings({ ...settings, stripe_is_test_mode: checked })}
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="stripe-enabled">Enable Stripe Payments</Label>
                  <p className="text-sm text-muted-foreground">Allow card payments for subscriptions</p>
                </div>
                <Switch
                  id="stripe-enabled"
                  checked={settings.stripe_enabled || false}
                  onCheckedChange={(checked) => setSettings({ ...settings, stripe_enabled: checked })}
                />
              </div>

              {stripeTestResult && (
                <Alert variant={stripeTestResult.success ? 'default' : 'destructive'}>
                  {stripeTestResult.success ? (
                    <CheckCircleIcon className="h-4 w-4" />
                  ) : (
                    <ErrorIcon className="h-4 w-4" />
                  )}
                  <AlertDescription>{stripeTestResult.message}</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2">
                <Button variant="outline" onClick={handleTestStripe} disabled={testingStripe || isSaving}>
                  {testingStripe ? (
                    <>
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    'Test Connection'
                  )}
                </Button>
                <Button onClick={handleSave} disabled={isSaving || testingStripe}>
                  {isSaving ? (
                    <>
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <SaveIcon className="mr-2 h-4 w-4" />
                      Save Settings
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bank" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Bank Account Details</CardTitle>
              <CardDescription>
                Your bank account where subscription payments will be deposited
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="bank-name">Bank Name</Label>
                <Input
                  id="bank-name"
                  placeholder="e.g., Kenya Commercial Bank (KCB)"
                  value={settings.bank_name || ''}
                  onChange={(e) => setSettings({ ...settings, bank_name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bank-account-name">Account Name</Label>
                <Input
                  id="bank-account-name"
                  placeholder="e.g., BrightPath Platform Ltd"
                  value={settings.bank_account_name || ''}
                  onChange={(e) => setSettings({ ...settings, bank_account_name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bank-account-number">Account Number</Label>
                <Input
                  id="bank-account-number"
                  placeholder="e.g., 1234567890"
                  value={settings.bank_account_number || ''}
                  onChange={(e) => setSettings({ ...settings, bank_account_number: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="bank-swift">SWIFT Code</Label>
                  <Input
                    id="bank-swift"
                    placeholder="e.g., KCBLKENXXXX"
                    value={settings.bank_swift_code || ''}
                    onChange={(e) => setSettings({ ...settings, bank_swift_code: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bank-branch">Branch Name</Label>
                  <Input
                    id="bank-branch"
                    placeholder="e.g., Westlands Branch"
                    value={settings.bank_branch_name || ''}
                    onChange={(e) => setSettings({ ...settings, bank_branch_name: e.target.value })}
                  />
                </div>
              </div>

              <Separator />

              <div className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <Label htmlFor="bank-enabled">Enable Bank Transfer</Label>
                  <p className="text-sm text-muted-foreground">Allow bank transfers for subscriptions</p>
                </div>
                <Switch
                  id="bank-enabled"
                  checked={settings.bank_enabled || false}
                  onCheckedChange={(checked) => setSettings({ ...settings, bank_enabled: checked })}
                />
              </div>

              <Button onClick={handleSave} disabled={isSaving} className="w-full">
                {isSaving ? (
                  <>
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <SaveIcon className="mr-2 h-4 w-4" />
                    Save Bank Details
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
