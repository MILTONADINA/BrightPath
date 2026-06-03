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
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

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
      prodConsole.error(error);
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
      prodConsole.error(error);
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
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CreditCardIcon sx={{ height: 20, width: 20 }} />
          Stripe Card Payments
        </CardTitle>
        <CardDescription>
          Configure Stripe to accept credit and debit card payments
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert>
          <InfoIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Get your API keys from the{' '}
            <a
              href="https://dashboard.stripe.com/apikeys"
              target="_blank"
              rel="noopener noreferrer"
              sx={{ fontWeight: 500, textDecoration: 'underline' }}
            >
              Stripe Dashboard
            </a>
            . Use test keys for testing (sk_test_..., pk_test_...).
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="stripe-secret-key">Secret Key</Label>
          <Input
            id="stripe-secret-key"
            type="password"
            placeholder="sk_test_... or sk_live_..."
            value={formData.secretKey}
            onChange={(e) => setFormData({ ...formData, secretKey: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
          <Input
            id="stripe-publishable-key"
            type="text"
            placeholder="pk_test_... or pk_live_..."
            value={formData.publishableKey}
            onChange={(e) => setFormData({ ...formData, publishableKey: e.target.value })}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="stripe-webhook-secret">Webhook Secret (Optional)</Label>
          <Input
            id="stripe-webhook-secret"
            type="password"
            placeholder="whsec_..."
            value={formData.webhookSecret}
            onChange={(e) => setFormData({ ...formData, webhookSecret: e.target.value })}
          />
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Required for webhook verification. Configure webhooks in Stripe Dashboard.
          </Box>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderRadius: 2, border: 1, borderColor: 'divider', p: 1.5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label htmlFor="stripe-test-mode">Test Mode</Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Use Stripe test environment</Box>
          </Box>
          <Switch
            id="stripe-test-mode"
            checked={formData.isTestMode}
            onCheckedChange={(checked) => setFormData({ ...formData, isTestMode: checked })}
          />
        </Box>

        {testResult && (
          <Alert variant={testResult.success ? 'default' : 'destructive'}>
            {testResult.success ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <ErrorIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>{testResult.message}</AlertDescription>
          </Alert>
        )}

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={handleTest} disabled={isTesting || isSubmitting}>
            {isTesting ? (
              <>
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                Testing...
              </>
            ) : (
              'Test Connection'
            )}
          </Button>
          <Button onClick={handleSave} disabled={isSubmitting || isTesting}>
            {isSubmitting ? (
              <>
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                Saving...
              </>
            ) : (
              'Save & Continue'
            )}
          </Button>
        </Box>

        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          Test cards: 4242 4242 4242 4242 (success), 4000 0000 0000 0002 (decline)
        </Box>
      </CardContent>
    </Card>
  );
}
