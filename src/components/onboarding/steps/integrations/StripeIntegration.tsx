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
import { useToast } from '@/hooks/useToast';
import { backendApi } from '@/lib/backend-api';

interface StripeIntegrationProps {
  onComplete?: () => void;
}

interface FormData {
  secretKey: string;
  publishableKey: string;
  webhookSecret: string;
  isTestMode: boolean;
}

interface TestResult {
  success: boolean;
  message: string;
}

export function StripeIntegration({ onComplete }: StripeIntegrationProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState<FormData>({
    secretKey: '',
    publishableKey: '',
    webhookSecret: '',
    isTestMode: true,
  });
  const [isTesting, setIsTesting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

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
      const { data } = await backendApi.post<{ success: boolean; message: string; details?: unknown }>(
        '/integrations/test/stripe',
        {
          provider: 'stripe',
          credentials: {
            secret_key: formData.secretKey,
            publishable_key: formData.publishableKey,
            is_test_mode: formData.isTestMode,
          }
        }
      );

      if (data?.success) {
        setTestResult({
          success: true,
          message: 'Stripe connected successfully!',
        });
      } else {
        setTestResult({
          success: false,
          message: data?.message || 'Connection test failed',
        });
      }
    } catch (error: unknown) {
      console.error(error);
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const errorMsg = err.response?.data?.message || err.message || 'Failed to test connection';
      setTestResult({
        success: false,
        message: errorMsg,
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
      const { data } = await backendApi.post(
        '/integrations/credentials',
        {
          type: 'stripe',
          provider: 'stripe',
          credentials: {
            secret_key: formData.secretKey,
            publishable_key: formData.publishableKey,
            webhook_secret: formData.webhookSecret,
            is_test_mode: formData.isTestMode,
          }
        }
      );

      if (data) {
        toast({
          title: 'Success',
          description: 'Stripe settings saved successfully',
        });
        onComplete?.();
      }
    } catch (error: unknown) {
      console.error(error);
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      const errorMsg = err.response?.data?.message || err.message || 'Failed to save Stripe settings';
      toast({
        title: 'Error',
        description: errorMsg,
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
