/**
 * Integrations
 * Configure M-Pesa, WhatsApp, SMS, Email, SSO
 */

import { useState, useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { useAPIKeys } from "@/hooks/useAPIKeys";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { SMSConfigDialog } from "@/components/integrations/SMSConfigDialog";
import { WhatsAppConfigDialog } from "@/components/integrations/WhatsAppConfigDialog";
import { SSOConfigDialog } from "@/components/integrations/SSOConfigDialog";
import { EmailConfigDialog } from "@/components/integrations/EmailConfigDialog";
import {
  useMpesaSettings,
  useSaveMpesaSettings,
  useTestMpesaConnection
} from "@/hooks/useIntegrations";
import { prodConsole } from "@/lib/production-logger";

export default function Integrations() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const mpesaConfigRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [isRegenerating, setIsRegenerating] = useState<string | null>(null);
  const [smsDialogOpen, setSmsDialogOpen] = useState(false);
  const [whatsappDialogOpen, setWhatsappDialogOpen] = useState(false);
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  // M-Pesa form state
  const [mpesaForm, setMpesaForm] = useState({
    shortcode: "",
    consumer_key: "",
    consumer_secret: "",
    passkey: "",
    is_sandbox: true,
    is_enabled: false,
  });

  // Load existing M-Pesa settings
  const { data: mpesaSettings, isLoading: isLoadingMpesa } = useMpesaSettings();

  useEffect(() => {
    if (mpesaSettings) {
      setMpesaForm({
        shortcode: mpesaSettings.shortcode || "",
        consumer_key: mpesaSettings.consumer_key || "",
        consumer_secret: mpesaSettings.consumer_secret || "",
        passkey: mpesaSettings.passkey || "",
        is_sandbox: mpesaSettings.environment === 'sandbox',
        is_enabled: !!mpesaSettings.is_enabled,
      });
    }
  }, [mpesaSettings]);

  // Load API keys
  const { apiKeys, isLoading: isLoadingAPIKeys, createAPIKey, revokeAPIKey } = useAPIKeys();
  const productionKey = apiKeys?.find((k) => k.name.toLowerCase().includes("production") && k.is_active);
  const testKey = apiKeys?.find((k) => k.name.toLowerCase().includes("test") && k.is_active);

  // Test Connection Hook
  const testConnectionMutation = useTestMpesaConnection();

  const handleTestConnection = () => {
    if (!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret) {
      toast.error("Please fill in all required M-Pesa credentials");
      return;
    }

    testConnectionMutation.mutate({
      shortcode: mpesaForm.shortcode,
      consumer_key: mpesaForm.consumer_key,
      consumer_secret: mpesaForm.consumer_secret,
      is_sandbox: mpesaForm.is_sandbox,
    });
  };

  // Save Settings Hook
  const saveMpesaMutation = useSaveMpesaSettings();

  const handleSaveConfiguration = () => {
    if (!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret || !mpesaForm.passkey) {
      toast.error("Please fill in all required fields");
      return;
    }

    saveMpesaMutation.mutate({
      formData: mpesaForm,
      existingId: mpesaSettings?.id
    });
  };

  const handleRegenerateKey = async (keyType: "production" | "test") => {
    if (!profile?.tenant_id) {
      toast.error("Tenant information not found");
      return;
    }

    setIsRegenerating(keyType);
    try {
      // Revoke existing key if it exists
      const existingKey = keyType === "production" ? productionKey : testKey;
      if (existingKey) {
        await revokeAPIKey(existingKey.id);
      }

      // Create new key
      const keyName = `${keyType === "production" ? "Production" : "Test"} API Key`;
      await createAPIKey({
        name: keyName,
        permissions: ["read", "write"], // Standard permissions, adjust if needed
        rate_limit: 1000,
      });

      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      // Success toast is handled by the hook
    } catch (error) {
       // Error toast handled by hooks mostly, but we can log if needed
       prodConsole.error("API Key regeneration error", error);
    } finally {
      setIsRegenerating(null);
    }
  };

  const integrations = [
    {
      id: 'mpesa',
      name: 'M-Pesa',
      description: 'Accept fee payments via M-Pesa',
      icon: SmartphoneIcon,
      status: mpesaSettings?.is_enabled ? 'active' : 'inactive',
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business',
      description: 'Send messages via WhatsApp',
      icon: ChatIcon,
      status: 'inactive',
    },
    {
      id: 'sms',
      name: 'SMS Gateway',
      description: 'Send SMS notifications',
      icon: SmartphoneIcon,
      status: 'inactive',
    },
    {
      id: 'email',
      name: 'Email Service',
      description: 'Send email notifications',
      icon: MailIcon,
      status: 'active',
    },
    {
      id: 'sso',
      name: 'Single Sign-On',
      description: 'Enable SSO authentication',
      icon: VpnKeyIcon,
      status: 'inactive',
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Integrations"
        description="Configure payment rails, messaging, and authentication"
      />

      {/* Integration Cards */}
      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        {integrations.map((integration) => {
          const Icon = integration.icon;
          const isActive = integration.status === 'active';

          return (
            <Card key={integration.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ p: 1, borderRadius: '8px', bgcolor: 'action.selected' }}>
                      <Icon sx={{ height: 20, width: 20 }} />
                    </Box>
                    <Box>
                      <CardTitle sx={{ fontSize: '1.125rem' }}>{integration.name}</CardTitle>
                      <CardDescription>{integration.description}</CardDescription>
                    </Box>
                  </Box>
                  <Badge variant={isActive ? 'default' : 'outline'}>
                    {isActive ? (
                      <>
                        <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Active
                      </>
                    ) : (
                      <>
                        <CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Inactive
                      </>
                    )}
                  </Badge>
                </Box>
              </CardHeader>
              <CardContent>
                <Button
                  variant={isActive ? 'outline' : 'default'}
                  sx={{ width: '100%' }}
                  onClick={() => {
                    if (integration.id === 'mpesa') {
                      // Scroll to M-Pesa configuration section
                      mpesaConfigRef.current?.scrollIntoView({ behavior: 'smooth' });
                    } else if (integration.id === 'sms') {
                      setSmsDialogOpen(true);
                    } else if (integration.id === 'whatsapp') {
                      setWhatsappDialogOpen(true);
                    } else if (integration.id === 'sso') {
                      setSsoDialogOpen(true);
                    } else if (integration.id === 'email') {
                      setEmailDialogOpen(true);
                    } else {
                      toast.info(t("integrations.configurationComingSoon", { name: integration.name }));
                    }
                  }}
                >
                  {isActive ? 'Configure' : 'Set Up'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      {/* M-Pesa Configuration */}
      <Card ref={mpesaConfigRef}>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
            M-Pesa Configuration
          </CardTitle>
          <CardDescription>
            Configure your M-Pesa integration for fee collection
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {isLoadingMpesa ? (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
              <LoadingSpinner />
            </Box>
          ) : (
            <>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="shortcode">Paybill/Till Number *</Label>
                  <Input
                    id="shortcode"
                    value={mpesaForm.shortcode}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, shortcode: e.target.value })}
                    placeholder="Enter shortcode (e.g., 174379)"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="consumer-key">Consumer Key *</Label>
                  <Input
                    id="consumer-key"
                    type="password"
                    value={mpesaForm.consumer_key}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, consumer_key: e.target.value })}
                    placeholder="••••••••"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="consumer-secret">Consumer Secret *</Label>
                  <Input
                    id="consumer-secret"
                    type="password"
                    value={mpesaForm.consumer_secret}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, consumer_secret: e.target.value })}
                    placeholder="••••••••"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="passkey">Passkey *</Label>
                  <Input
                    id="passkey"
                    type="password"
                    value={mpesaForm.passkey}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, passkey: e.target.value })}
                    placeholder="••••••••"
                  />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label>Use Sandbox (Test Mode)</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable for testing with M-Pesa sandbox</Box>
                </Box>
                <Switch
                  checked={mpesaForm.is_sandbox}
                  onCheckedChange={(checked) => setMpesaForm({ ...mpesaForm, is_sandbox: checked })}
                />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label>Enable M-Pesa Payments</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Accept payments via M-Pesa</Box>
                </Box>
                <Switch
                  checked={mpesaForm.is_enabled}
                  onCheckedChange={(checked) => setMpesaForm({ ...mpesaForm, is_enabled: checked })}
                  disabled={!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret || !mpesaForm.passkey}
                />
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button onClick={handleTestConnection} disabled={testConnectionMutation.isPending || !mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret}>
                  {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSaveConfiguration}
                  disabled={saveMpesaMutation.isPending}
                >
                  {saveMpesaMutation.isPending ? "Saving..." : "Save Configuration"}
                </Button>
              </Box>
            </>
          )}
        </CardContent>
      </Card>

      {/* API Keys */}
      <FeatureGate featureKey="api_access">
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <VpnKeyIcon sx={{ height: 20, width: 20 }} />
              API Keys
            </CardTitle>
            <CardDescription>
              Manage API keys for external integrations
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingAPIKeys ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <LoadingSpinner />
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box>
                    <Box component="h4" sx={{ fontWeight: 500 }}>Production API Key</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                      {productionKey ? `${productionKey.key_prefix}••••••••` : "No production key"}
                    </Box>
                    {productionKey?.expires_at && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        Expires: {new Date(productionKey.expires_at).toLocaleDateString()}
                      </Box>
                    )}
                  </Box>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerateKey("production")}
                    disabled={isRegenerating === "production"}
                  >
                    {isRegenerating === "production" ? "Regenerating..." : "Regenerate"}
                  </Button>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box>
                    <Box component="h4" sx={{ fontWeight: 500 }}>Test API Key</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontFamily: 'monospace' }}>
                      {testKey ? `${testKey.key_prefix}••••••••` : "No test key"}
                    </Box>
                    {testKey?.expires_at && (
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                        Expires: {new Date(testKey.expires_at).toLocaleDateString()}
                      </Box>
                    )}
                  </Box>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerateKey("test")}
                    disabled={isRegenerating === "test"}
                  >
                    {isRegenerating === "test" ? "Regenerating..." : "Regenerate"}
                  </Button>
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </FeatureGate>

      {/* SMS Configuration Dialog */}
      <SMSConfigDialog open={smsDialogOpen} onOpenChange={setSmsDialogOpen} />

      {/* WhatsApp Configuration Dialog */}
      <WhatsAppConfigDialog open={whatsappDialogOpen} onOpenChange={setWhatsappDialogOpen} />

      {/* SSO Configuration Dialog */}
      <SSOConfigDialog open={ssoDialogOpen} onOpenChange={setSsoDialogOpen} />

      {/* Email Configuration Dialog */}
      <EmailConfigDialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen} />
    </Box>
  );
}
