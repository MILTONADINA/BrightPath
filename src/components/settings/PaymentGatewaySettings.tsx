/**
 * Payment Gateway Settings Component
 * Allows admins to configure M-Pesa and Stripe credentials
 * Uses shared usePaymentGatewaySettings hook for centralized logic
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { usePaymentGatewaySettings } from "@/hooks/usePaymentGatewaySettings";
import { Loader2, Shield, CheckCircle2, AlertCircle } from "lucide-react";

export function PaymentGatewaySettings() {
  const {
    mpesaSettings,
    stripeSettings,
    isLoading,
    isSaving,
    isTesting,
    mpesaConfigured,
    stripeConfigured,
    setMpesaSettings,
    setStripeSettings,
    saveMpesaSettings,
    saveStripeSettings,
    testMpesaConnection,
    testStripeConnection,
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

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  const mpesaConfigured = mpesaSettings.shortcode && mpesaSettings.consumer_key && mpesaSettings.consumer_secret && mpesaSettings.passkey;
  const stripeConfigured = stripeSettings.secret_key && stripeSettings.publishable_key;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Payment Gateway Configuration
        </CardTitle>
        <CardDescription>
          Configure payment providers for online payments and plan upgrades
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="mpesa">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="mpesa" className="flex items-center gap-2">
              M-Pesa
              {mpesaConfigured && <CheckCircle2 className="h-4 w-4 text-success" />}
            </TabsTrigger>
            <TabsTrigger value="stripe" className="flex items-center gap-2">
              Stripe
              {stripeConfigured && <CheckCircle2 className="h-4 w-4 text-success" />}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mpesa" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Get your M-Pesa credentials from{" "}
                <a
                  href="https://developer.safaricom.co.ke"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Safaricom Daraja Portal
                </a>
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Enable M-Pesa</Label>
                <Switch
                  checked={mpesaSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_enabled: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label>Sandbox Mode</Label>
                <Switch
                  checked={mpesaSettings.is_sandbox}
                  onCheckedChange={(checked) =>
                    setMpesaSettings({ ...mpesaSettings, is_sandbox: checked })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mpesa-shortcode">Shortcode / Till Number</Label>
                <Input
                  id="mpesa-shortcode"
                  value={mpesaSettings.shortcode}
                  onChange={(e) =>
                    setMpesaSettings({ ...mpesaSettings, shortcode: e.target.value })
                  }
                  placeholder="174379"
                />
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleSaveMpesa}
                  disabled={isSaving}
                  className="flex-1"
                >
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save M-Pesa Settings
                </Button>
                <Button
                  onClick={handleTestMpesa}
                  disabled={!mpesaConfigured || isTesting === "mpesa"}
                  variant="outline"
                >
                  {isTesting === "mpesa" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Test Connection
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="stripe" className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Get your Stripe credentials from{" "}
                <a
                  href="https://dashboard.stripe.com/apikeys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  Stripe Dashboard
                </a>
              </AlertDescription>
            </Alert>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Enable Stripe</Label>
                <Switch
                  checked={stripeSettings.is_enabled}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_enabled: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label>Test Mode</Label>
                <Switch
                  checked={stripeSettings.is_test_mode}
                  onCheckedChange={(checked) =>
                    setStripeSettings({ ...stripeSettings, is_test_mode: checked })
                  }
                />
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="stripe-publishable-key">Publishable Key</Label>
                <Input
                  id="stripe-publishable-key"
                  value={stripeSettings.publishable_key}
                  onChange={(e) =>
                    setStripeSettings({ ...stripeSettings, publishable_key: e.target.value })
                  }
                  placeholder="pk_test_... or pk_live_..."
                />
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleSaveStripe}
                  disabled={isSaving}
                  className="flex-1"
                >
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Stripe Settings
                </Button>
                <Button
                  onClick={handleTestStripe}
                  disabled={!stripeConfigured || isTesting === "stripe"}
                  variant="outline"
                >
                  {isTesting === "stripe" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Test Connection
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
