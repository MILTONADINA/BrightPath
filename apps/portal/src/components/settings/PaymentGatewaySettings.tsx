/**
 * Payment Gateway Settings Component
 * Allows admins to configure M-Pesa and Stripe credentials
 * Uses shared usePaymentGatewaySettings hook for centralized logic
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SecurityIcon from "@mui/icons-material/Security";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { usePaymentGatewaySettings } from "@/hooks/usePaymentGatewaySettings";
import { PaymentGatewayStateCard } from "./PaymentGatewayStateCard";
import { Box } from "@mui/material";

export function PaymentGatewaySettings() {
  const {
    mpesaSettings,
    stripeSettings,
    isLoading,
    isSaving,
    isTesting,
    loadError,
    mpesaConfigured,
    stripeConfigured,
    setMpesaSettings,
    setStripeSettings,
    saveMpesaSettings,
    saveStripeSettings,
    testMpesaConnection,
    testStripeConnection,
    reloadSettings,
  } = usePaymentGatewaySettings();

  const handleSaveMpesa = async () => {
    await saveMpesaSettings(mpesaSettings);
  };

  const handleSaveStripe = async () => {
    await saveStripeSettings(stripeSettings);
  };

  const handleTestMpesa = async () => {
    await testMpesaConnection();
  };

  const handleTestStripe = async () => {
    await testStripeConnection();
  };

  // A read failure is NOT "no gateway configured": rendering the blank fallback
  // form would let Save overwrite live credentials with `is_enabled: false`.
  if (isLoading || loadError) {
    return (
      <PaymentGatewayStateCard loadError={loadError} onRetry={() => { void reloadSettings(); }} />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SecurityIcon sx={{ height: 20, width: 20 }} />
          Payment Gateway Configuration
        </CardTitle>
        <CardDescription>
          Configure payment providers for online payments and plan upgrades
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="mpesa">
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="mpesa" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              M-Pesa
              {mpesaConfigured && <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />}
            </TabsTrigger>
            <TabsTrigger value="stripe" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              Stripe
              {stripeConfigured && <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mpesa" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Get your M-Pesa credentials from{" "}
                <Box component="a"
                  href="https://developer.safaricom.co.ke"
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textDecoration: 'underline' }}
                >
                  Safaricom Daraja Portal
                </Box>
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Enable M-Pesa</Label>
                <Switch
                  checked={mpesaSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_enabled: checked })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Sandbox Mode</Label>
                <Switch
                  checked={mpesaSettings.is_sandbox}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_sandbox: checked })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="mpesa-shortcode">Shortcode / Till Number</Label>
                <Input
                  id="mpesa-shortcode"
                  value={mpesaSettings.shortcode}
                  onChange={(e) =>
                    setMpesaSettings({ ...mpesaSettings, shortcode: e.target.value })
                  }
                  placeholder="174379"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="mpesa-consumer-key">Consumer Key</Label>
                <Input
                  id="mpesa-consumer-key"
                  type="password"
                  value={mpesaSettings.consumer_key}
                  onChange={(e) =>
                    setMpesaSettings({ ...mpesaSettings, consumer_key: e.target.value })
                  }
                  placeholder="Paste your consumer key here"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="mpesa-consumer-secret">Consumer Secret</Label>
                <Input
                  id="mpesa-consumer-secret"
                  type="password"
                  value={mpesaSettings.consumer_secret}
                  onChange={(e) =>
                    setMpesaSettings({ ...mpesaSettings, consumer_secret: e.target.value })
                  }
                  placeholder="Paste your consumer secret here"
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="mpesa-passkey">Passkey</Label>
                <Input
                  id="mpesa-passkey"
                  type="password"
                  value={mpesaSettings.passkey}
                  onChange={(e) =>
                    setMpesaSettings({ ...mpesaSettings, passkey: e.target.value })
                  }
                  placeholder="Paste your passkey here"
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  onClick={() => { void handleSaveMpesa(); }}
                  disabled={isSaving}
                  sx={{ flex: 1 }}
                >
                  {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Save M-Pesa Settings
                </Button>
                <Button
                  onClick={() => { void handleTestMpesa(); }}
                  disabled={!mpesaConfigured || isTesting === "mpesa"}
                  variant="outline"
                >
                  {isTesting === "mpesa" && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Test Connection
                </Button>
              </Box>
            </Box>
          </TabsContent>

          <TabsContent value="stripe" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Get your Stripe credentials from{" "}
                <Box component="a"
                  href="https://dashboard.stripe.com/apikeys"
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textDecoration: 'underline' }}
                >
                  Stripe Dashboard
                </Box>
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Enable Stripe</Label>
                <Switch
                  checked={stripeSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_enabled: checked })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Label>Test Mode</Label>
                <Switch
                  checked={stripeSettings.is_test_mode}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_test_mode: checked })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-secret-key">Secret Key</Label>
                <Input
                  id="stripe-secret-key"
                  type="password"
                  value={stripeSettings.secret_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, secret_key: e.target.value })
                  }
                  placeholder="sk_test_... or sk_live_..."
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
                <Input
                  id="stripe-publishable-key"
                  value={stripeSettings.publishable_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, publishable_key: e.target.value })
                  }
                  placeholder="pk_test_... or pk_live_..."
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="stripe-webhook-secret">Webhook Secret</Label>
                <Input
                  id="stripe-webhook-secret"
                  type="password"
                  value={stripeSettings.webhook_secret}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, webhook_secret: e.target.value })
                  }
                  placeholder="whsec_..."
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  onClick={() => { void handleSaveStripe(); }}
                  disabled={isSaving}
                  sx={{ flex: 1 }}
                >
                  {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Save Stripe Settings
                </Button>
                <Button
                  onClick={() => { void handleTestStripe(); }}
                  disabled={!stripeConfigured || isTesting === "stripe"}
                  variant="outline"
                >
                  {isTesting === "stripe" && <CircularProgress size={16} sx={{ mr: 1 }} />}
                  Test Connection
                </Button>
              </Box>
            </Box>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
