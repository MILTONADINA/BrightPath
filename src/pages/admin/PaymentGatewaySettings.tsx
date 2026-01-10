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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Payment Gateway Settings"
        description="Configure payment integrations for fee collection"
      />

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className={mpesaSettings.is_enabled ? "border-green-200" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">M-Pesa</CardTitle>
            {mpesaConfigured ? (
              <CheckCircleIcon className="h-4 w-4 text-green-500" />
            ) : (
              <WarningIcon className="h-4 w-4 text-yellow-500" />
            )}
          </CardHeader>
          <CardContent>
            <Badge variant={mpesaSettings.is_enabled ? "default" : "secondary"}>
              {mpesaSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
            <p className="text-xs text-muted-foreground mt-2">
              {mpesaConfigured ? "Configuration complete" : "Not configured"}
            </p>
          </CardContent>
        </Card>

        <Card className={stripeSettings.is_enabled ? "border-green-200" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stripe</CardTitle>
            {stripeConfigured ? (
              <CheckCircleIcon className="h-4 w-4 text-green-500" />
            ) : (
              <WarningIcon className="h-4 w-4 text-yellow-500" />
            )}
          </CardHeader>
          <CardContent>
            <Badge variant={stripeSettings.is_enabled ? "default" : "secondary"}>
              {stripeSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
            <p className="text-xs text-muted-foreground mt-2">
              {stripeConfigured ? "Configuration complete" : "Not configured"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Configuration Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="mpesa">M-Pesa</TabsTrigger>
          <TabsTrigger value="stripe">Stripe</TabsTrigger>
        </TabsList>

        {/* M-Pesa Settings */}
        <TabsContent value="mpesa" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>M-Pesa Configuration</CardTitle>
              <CardDescription>Configure your M-Pesa Daraja API credentials</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="mpesa-enabled">Enable M-Pesa Payments</Label>
                  <p className="text-sm text-muted-foreground">
                    Accept payments via M-Pesa
                  </p>
                </div>
                <Switch
                  id="mpesa-enabled"
                  checked={mpesaSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_enabled: checked })
                  }
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="shortcode">Business Shortcode</Label>
                  <Input
                    id="shortcode"
                    placeholder="174379"
                    value={mpesaSettings.shortcode}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, shortcode: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="passkey">Lipa Na M-Pesa Passkey</Label>
                  <Input
                    id="passkey"
                    type="password"
                    value={mpesaSettings.passkey}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, passkey: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="consumer-key">Consumer Key</Label>
                  <Input
                    id="consumer-key"
                    type="password"
                    value={mpesaSettings.consumer_key}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, consumer_key: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="consumer-secret">Consumer Secret</Label>
                  <Input
                    id="consumer-secret"
                    type="password"
                    value={mpesaSettings.consumer_secret}
                    onChange={(e) =>
                      setMpesaSettings({ ...mpesaSettings, consumer_secret: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="mpesa-sandbox"
                  checked={mpesaSettings.is_sandbox}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_sandbox: checked })
                  }
                />
                <Label htmlFor="mpesa-sandbox">Sandbox Mode (Testing)</Label>
              </div>

              <div className="flex gap-4">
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
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Stripe Settings */}
        <TabsContent value="stripe" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Stripe Configuration</CardTitle>
              <CardDescription>Configure your Stripe API credentials</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="stripe-enabled">Enable Stripe Payments</Label>
                  <p className="text-sm text-muted-foreground">
                    Accept card payments via Stripe
                  </p>
                </div>
                <Switch
                  id="stripe-enabled"
                  checked={stripeSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_enabled: checked })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="publishable-key">Publishable Key</Label>
                <Input
                  id="publishable-key"
                  placeholder="pk_test_..."
                  value={stripeSettings.publishable_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, publishable_key: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  id="stripe-test"
                  checked={stripeSettings.is_test_mode}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_test_mode: checked })
                  }
                />
                <Label htmlFor="stripe-test">Test Mode</Label>
              </div>

              <div className="flex gap-4">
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
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
