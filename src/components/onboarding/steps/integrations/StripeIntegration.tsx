import { useState } from 'react';
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface StripeIntegrationProps {
  onComplete?: () => void;
  correlationId?: string;
}

export function StripeIntegration({ onComplete, correlationId }: StripeIntegrationProps) {
  const [formData, setFormData] = useState({
    secretKey: '',
    publishableKey: '',
    webhookSecret: '',
    isTestMode: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const { toast } = useToast();

  const handleTest = async () => {
    if (!formData.secretKey || !formData.publishableKey) {
      toast({
        title: 'Missing credentials',
        description: 'Please enter both secret key and publishable key',
        variant: 'destructive',
      });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('test-stripe-connection', {
        body: {
          secret_key: formData.secretKey,
          publishable_key: formData.publishableKey,
          is_test_mode: formData.isTestMode,
        },
      });

      if (error) throw error;

      if (data?.success) {
        setTestResult({
          success: true,
          message: `Stripe connected successfully! Account: ${data.account_id}`,
        });
      } else {
        setTestResult({
          success: false,
          message: data?.message || 'Connection test failed',
        });
      }
    } catch (error) {
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : 'Failed to test connection',
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = async () => {
    if (!formData.secretKey || !formData.publishableKey) {
      toast({
        title: 'Missing credentials',
        description: 'Please enter both secret key and publishable key',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.functions.invoke('store-integration-credentials', {
        body: {
          integration_type: 'stripe',
          credentials: {
            secret_key: formData.secretKey,
            publishable_key: formData.publishableKey,
            webhook_secret: formData.webhookSecret,
            is_test_mode: formData.isTestMode,
          },
          correlation_id: correlationId,
        },
      });

      if (error) throw error;

      if (data?.success) {
        toast({
          title: 'Success',
          description: 'Stripe settings saved successfully',
        });
        onComplete?.();
      } else {
        throw new Error(data?.message || 'Failed to save settings');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save Stripe settings',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCardIcon className="h-5 w-5" />
          Stripe Card Payments
        </CardTitle>
        <CardDescription>
          Configure Stripe to accept credit and debit card payments
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <InfoIcon className="h-4 w-4" />
          <AlertDescription>
            Get your API keys from the{' '}
            <a
              href="https://dashboard.stripe.com/apikeys"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline"
            >
              Stripe Dashboard
            </a>
            . Use test keys for testing (sk_test_..., pk_test_...).
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label htmlFor="stripe-secret-key">Secret Key</Label>
          <Input
            id="stripe-secret-key"
            type="password"
            placeholder="sk_test_... or sk_live_..."
            value={formData.secretKey}
            onChange={(e) => setFormData({ ...formData, secretKey: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
          <Input
            id="stripe-publishable-key"
            type="text"
            placeholder="pk_test_... or pk_live_..."
            value={formData.publishableKey}
            onChange={(e) => setFormData({ ...formData, publishableKey: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="stripe-webhook-secret">Webhook Secret (Optional)</Label>
          <Input
            id="stripe-webhook-secret"
            type="password"
            placeholder="whsec_..."
            value={formData.webhookSecret}
            onChange={(e) => setFormData({ ...formData, webhookSecret: e.target.value })}
          />
          <p className="text-sm text-muted-foreground">
            Required for webhook verification. Configure webhooks in Stripe Dashboard.
          </p>
        </div>

        <div className="flex items-center justify-between rounded-lg border p-3">
          <div className="space-y-0.5">
            <Label htmlFor="stripe-test-mode">Test Mode</Label>
            <p className="text-sm text-muted-foreground">Use Stripe test environment</p>
          </div>
          <Switch
            id="stripe-test-mode"
            checked={formData.isTestMode}
            onCheckedChange={(checked) => setFormData({ ...formData, isTestMode: checked })}
          />
        </div>

        {testResult && (
          <Alert variant={testResult.success ? 'default' : 'destructive'}>
            {testResult.success ? (
              <CheckCircleIcon className="h-4 w-4" />
            ) : (
              <ErrorIcon className="h-4 w-4" />
            )}
            <AlertDescription>{testResult.message}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <Button variant="outline" onClick={handleTest} disabled={isTesting || isSubmitting}>
            {isTesting ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Testing...
              </>
            ) : (
              'Test Connection'
            )}
          </Button>
          <Button onClick={handleSave} disabled={isSubmitting || isTesting}>
            {isSubmitting ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save & Continue'
            )}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Test cards: 4242 4242 4242 4242 (success), 4000 0000 0000 0002 (decline)
        </p>
      </CardContent>
    </Card>
  );
}
