/**
 * Payment Gateway Settings
 * Configure M-Pesa and Stripe payment integrations
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { usePaymentGatewaySettings } from "@/hooks/usePaymentGatewaySettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function PaymentGatewaySettings() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("mpesa");

  const {
    mpesaSettings,
    stripeSettings,
    setMpesaSettings,
    setStripeSettings,
    saveMpesaSettings,
    saveStripeSettings,
    testMpesaConnection,
    testStripeConnection,
    isLoading,
    isSaving,
    isTesting,
    mpesaConfigured,
    stripeConfigured,
  } = usePaymentGatewaySettings();

  const handleSaveMpesa = async () => {
    await saveMpesaSettings(mpesaSettings);
  };

  const handleSaveStripe = async () => {
    await saveStripeSettings(stripeSettings);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Payment Gateway Settings"
        description="Configure payment integrations for fee collection"
      />

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card sx={mpesaSettings.is_enabled ? { borderColor: 'success.light' } : {}}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>M-Pesa</CardTitle>
            {mpesaConfigured ? (
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            ) : (
              <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            )}
          </CardHeader>
          <CardContent>
            <Badge variant={mpesaSettings.is_enabled ? "default" : "secondary"}>
              {mpesaSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              {mpesaConfigured ? "Configuration complete" : "Not configured"}
            </Box>
          </CardContent>
        </Card>

        <Card sx={stripeSettings.is_enabled ? { borderColor: 'success.light' } : {}}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stripe</CardTitle>
            {stripeConfigured ? (
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            ) : (
              <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
            )}
          </CardHeader>
          <CardContent>
            <Badge variant={stripeSettings.is_enabled ? "default" : "secondary"}>
              {stripeSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              {stripeConfigured ? "Configuration complete" : "Not configured"}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Configuration Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <TabsTrigger value="mpesa">M-Pesa</TabsTrigger>
          <TabsTrigger value="stripe">Stripe</TabsTrigger>
        </TabsList>

        {/* M-Pesa Settings */}
        <TabsContent value="mpesa" sx={{ mt: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>M-Pesa Configuration</CardTitle>
              <CardDescription>Configure your M-Pesa Daraja API credentials</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="mpesa-enabled">Enable M-Pesa Payments</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Accept payments via M-Pesa
                  </Box>
                </Box>
                <Switch
                  id="mpesa-enabled"
                  checked={mpesaSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_enabled: checked })
                  }
                />
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="shortcode">Business Shortcode</Label>
                  <Input
                    id="shortcode"
                    placeholder="174379"
                    value={mpesaSettings.shortcode}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, shortcode: e.target.value })
                    }
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="passkey">Lipa Na M-Pesa Passkey</Label>
                  <Input
                    id="passkey"
                    type="password"
                    value={mpesaSettings.passkey}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, passkey: e.target.value })
                    }
                  />
                </Box>
              </Box>

              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="consumer-key">Consumer Key</Label>
                  <Input
                    id="consumer-key"
                    type="password"
                    value={mpesaSettings.consumer_key}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, consumer_key: e.target.value })
                    }
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="consumer-secret">Consumer Secret</Label>
                  <Input
                    id="consumer-secret"
                    type="password"
                    value={mpesaSettings.consumer_secret}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, consumer_secret: e.target.value })
                    }
                  />
                </Box>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="mpesa-sandbox"
                  checked={mpesaSettings.is_sandbox}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_sandbox: checked })
                  }
                />
                <Label htmlFor="mpesa-sandbox">Sandbox Mode (Testing)</Label>
              </Box>

              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button onClick={handleSaveMpesa} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save M-Pesa Settings"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => testMpesaConnection()}
                  disabled={isTesting === "mpesa" || !mpesaConfigured}
                >
                  {isTesting === "mpesa" ? "Testing..." : "Test Connection"}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Stripe Settings */}
        <TabsContent value="stripe" sx={{ mt: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle>Stripe Configuration</CardTitle>
              <CardDescription>Configure your Stripe API credentials</CardDescription>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="stripe-enabled">Enable Stripe Payments</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Accept card payments via Stripe
                  </Box>
                </Box>
                <Switch
                  id="stripe-enabled"
                  checked={stripeSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_enabled: checked })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="publishable-key">Publishable Key</Label>
                <Input
                  id="publishable-key"
                  placeholder="pk_test_..."
                  value={stripeSettings.publishable_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, publishable_key: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="secret-key">Secret Key</Label>
                <Input
                  id="secret-key"
                  type="password"
                  placeholder="sk_test_..."
                  value={stripeSettings.secret_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, secret_key: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="webhook-secret">Webhook Secret</Label>
                <Input
                  id="webhook-secret"
                  type="password"
                  placeholder="whsec_..."
                  value={stripeSettings.webhook_secret}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, webhook_secret: e.target.value })
                  }
                />
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Switch
                  id="stripe-test"
                  checked={stripeSettings.is_test_mode}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_test_mode: checked })
                  }
                />
                <Label htmlFor="stripe-test">Test Mode</Label>
              </Box>

              <Box sx={{ display: 'flex', gap: 2 }}>
                <Button onClick={handleSaveStripe} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Stripe Settings"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => testStripeConnection()}
                  disabled={isTesting === "stripe" || !stripeConfigured}
                >
                  {isTesting === "stripe" ? "Testing..." : "Test Connection"}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
