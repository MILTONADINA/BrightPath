import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import Box from "@mui/material/Box";

interface StripeSettings {
  is_enabled: boolean;
  publishable_key: string;
  secret_key: string;
  webhook_secret: string;
  is_test_mode: boolean;
}

interface StripeSettingsTabProps {
  stripeSettings: StripeSettings;
  setStripeSettings: (settings: StripeSettings) => void;
  onSave: () => void;
  onTest: () => void;
  isSaving: boolean;
  isTesting: string | false;
  stripeConfigured: boolean;
}

export function StripeSettingsTab({
  stripeSettings,
  setStripeSettings,
  onSave,
  onTest,
  isSaving,
  isTesting,
  stripeConfigured,
}: StripeSettingsTabProps) {
  return (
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
          <Button onClick={onSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save Stripe Settings"}
          </Button>
          <Button
            variant="outline"
            onClick={onTest}
            disabled={isTesting === "stripe" || !stripeConfigured}
          >
            {isTesting === "stripe" ? "Testing..." : "Test Connection"}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
