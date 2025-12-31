/**
 * Integrations
 * Configure M-Pesa, WhatsApp, SMS, Email, SSO
 */

import { useState, useEffect } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CancelIcon from "@mui/icons-material/Cancel";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { backendApi } from "@/lib/backend-api";
import { useAPIKeys } from "@/hooks/useAPIKeys";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { SMSConfigDialog } from "@/components/integrations/SMSConfigDialog";
import { WhatsAppConfigDialog } from "@/components/integrations/WhatsAppConfigDialog";
import { SSOConfigDialog } from "@/components/integrations/SSOConfigDialog";
import { EmailConfigDialog } from "@/components/integrations/EmailConfigDialog";

export default function Integrations() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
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
  const { data: mpesaSettings, isLoading: isLoadingMpesa } = useQuery({
    queryKey: ["mpesa-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("mpesa_settings")
        .select("id, shortcode, consumer_key, consumer_secret, passkey, environment, is_enabled")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  useEffect(() => {
    if (mpesaSettings) {
      setMpesaForm({
        shortcode: mpesaSettings.shortcode || "",
        consumer_key: mpesaSettings.consumer_key || "",
        consumer_secret: mpesaSettings.consumer_secret || "",
        passkey: mpesaSettings.passkey || "",
        is_sandbox: mpesaSettings.environment === 'sandbox',
        is_enabled: !!mpesaSettings.is_enabled, // ensure boolean
      });
    }
  }, [mpesaSettings]);

  // Load API keys
  const { apiKeys, isLoading: isLoadingAPIKeys, createAPIKey, revokeAPIKey } = useAPIKeys();
  const productionKey = apiKeys?.find((k) => k.name.toLowerCase().includes("production") && k.is_active);
  const testKey = apiKeys?.find((k) => k.name.toLowerCase().includes("test") && k.is_active);

  const handleTestConnection = async () => {
    if (!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret) {
      toast.error("Please fill in all required M-Pesa credentials");
      return;
    }

    setIsTesting(true);
    try {
      const { data, error } = await supabase.functions.invoke("test-mpesa-connection", {
        body: {
          shortcode: mpesaForm.shortcode,
          consumer_key: mpesaForm.consumer_key,
          consumer_secret: mpesaForm.consumer_secret,
          is_sandbox: mpesaForm.is_sandbox,
        },
      });

      if (error) throw error;

      if (data?.success) {
        toast.success("M-Pesa connection test successful!");
      } else {
        toast.error(`Connection test failed: ${data?.error || "Unknown error"}`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Connection test failed";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("M-Pesa connection test error:", error);
      toast.error(`Connection test failed: ${errorMessage}`);
    } finally {
      setIsTesting(false);
    }
  };

  const saveMpesaMutation = useMutation({
    mutationFn: async (formData: typeof mpesaForm) => {
      if (!profile?.tenant_id) throw new Error("Tenant information not found");

      const payload = {
        tenant_id: profile.tenant_id,
        shortcode: formData.shortcode.trim(),
        consumer_key: formData.consumer_key.trim(),
        consumer_secret: formData.consumer_secret.trim(),
        passkey: formData.passkey.trim(),
        environment: formData.is_sandbox ? 'sandbox' : 'production',
        is_enabled: formData.is_enabled,
        // callback_url removed from column, managed by logic
      };

      if (mpesaSettings?.id) {
        const { error } = await supabase
          .from("mpesa_settings")
          .update(payload)
          .eq("id", mpesaSettings.id);
        if (error) throw error;
      } else {
        // Use backend API for M-Pesa settings
        await backendApi.post("/integrations/mpesa", payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["mpesa-settings", profile?.tenant_id] });
      toast.success("M-Pesa configuration saved successfully");
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save M-Pesa configuration:", error);
      toast.error(`Failed to save configuration: ${error.message}`);
    },
  });

  const handleSaveConfiguration = async () => {
    if (!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret || !mpesaForm.passkey) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsSaving(true);
    try {
      await saveMpesaMutation.mutateAsync(mpesaForm);
    } catch (error) {
      // Error handled in mutation
    } finally {
      setIsSaving(false);
    }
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
        revokeAPIKey(existingKey.id);
      }

      // Create new key
      const keyName = `${keyType === "production" ? "Production" : "Test"} API Key`;
      const { data, error } = await supabase.rpc("create_api_key", {
        name: keyName,
        permissions: ["read", "write"],
        rate_limit: 1000,
      });

      if (error) throw error;

      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast.success(`${keyType === "production" ? "Production" : "Test"} API key regenerated successfully`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to regenerate API key";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to regenerate API key:", error);
      toast.error(`Failed to regenerate API key: ${errorMessage}`);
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
      status: 'inactive',
      color: 'text-green-600',
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business',
      description: 'Send messages via WhatsApp',
      icon: ChatIcon,
      status: 'inactive',
      color: 'text-green-600',
    },
    {
      id: 'sms',
      name: 'SMS Gateway',
      description: 'Send SMS notifications',
      icon: SmartphoneIcon,
      status: 'inactive',
      color: 'text-blue-600',
    },
    {
      id: 'email',
      name: 'Email Service',
      description: 'Send email notifications',
      icon: MailIcon,
      status: 'active',
      color: 'text-purple-600',
    },
    {
      id: 'sso',
      name: 'Single Sign-On',
      description: 'Enable SSO authentication',
      icon: VpnKeyIcon,
      status: 'inactive',
      color: 'text-orange-600',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Configure payment rails, messaging, and authentication"
      />

      {/* Integration Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {integrations.map((integration) => {
          const Icon = integration.icon;
          const isActive = integration.status === 'active';

          return (
            <Card key={integration.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-accent/50 ${integration.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{integration.name}</CardTitle>
                      <CardDescription>{integration.description}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={isActive ? 'default' : 'outline'}>
                    {isActive ? (
                      <>
                        <CheckCircleIcon className="h-3 w-3 mr-1" />
                        Active
                      </>
                    ) : (
                      <>
                        <CancelIcon className="h-3 w-3 mr-1" />
                        Inactive
                      </>
                    )}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Button
                  variant={isActive ? 'outline' : 'default'}
                  className="w-full"
                  onClick={() => {
                    if (integration.id === 'mpesa') {
                      // Scroll to M-Pesa configuration section
                      document.getElementById('mpesa-config')?.scrollIntoView({ behavior: 'smooth' });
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
      </div>

      {/* M-Pesa Configuration */}
      <Card id="mpesa-config">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AttachMoneyIcon className="h-5 w-5" />
            M-Pesa Configuration
          </CardTitle>
          <CardDescription>
            Configure your M-Pesa integration for fee collection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingMpesa ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner />
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="shortcode">Paybill/Till Number *</Label>
                  <Input
                    id="shortcode"
                    value={mpesaForm.shortcode}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, shortcode: e.target.value })}
                    placeholder="Enter shortcode (e.g., 174379)"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="consumer-key">Consumer Key *</Label>
                  <Input
                    id="consumer-key"
                    type="password"
                    value={mpesaForm.consumer_key}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, consumer_key: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="consumer-secret">Consumer Secret *</Label>
                  <Input
                    id="consumer-secret"
                    type="password"
                    value={mpesaForm.consumer_secret}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, consumer_secret: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="passkey">Passkey *</Label>
                  <Input
                    id="passkey"
                    type="password"
                    value={mpesaForm.passkey}
                    onChange={(e) => setMpesaForm({ ...mpesaForm, passkey: e.target.value })}
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-4">
                <div className="space-y-0.5">
                  <Label>Use Sandbox (Test Mode)</Label>
                  <p className="text-sm text-muted-foreground">Enable for testing with M-Pesa sandbox</p>
                </div>
                <Switch
                  checked={mpesaForm.is_sandbox}
                  onCheckedChange={(checked) => setMpesaForm({ ...mpesaForm, is_sandbox: checked })}
                />
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="space-y-0.5">
                  <Label>Enable M-Pesa Payments</Label>
                  <p className="text-sm text-muted-foreground">Accept payments via M-Pesa</p>
                </div>
                <Switch
                  checked={mpesaForm.is_enabled}
                  onCheckedChange={(checked) => setMpesaForm({ ...mpesaForm, is_enabled: checked })}
                  disabled={!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret || !mpesaForm.passkey}
                />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleTestConnection} disabled={isTesting || !mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret}>
                  {isTesting ? "Testing..." : "Test Connection"}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSaveConfiguration}
                  disabled={isSaving || saveMpesaMutation.isPending}
                >
                  {isSaving || saveMpesaMutation.isPending ? "Saving..." : "Save Configuration"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* API Keys */}
      <FeatureGate featureKey="api_access">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <VpnKeyIcon className="h-5 w-5" />
              API Keys
            </CardTitle>
            <CardDescription>
              Manage API keys for external integrations
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingAPIKeys ? (
              <div className="flex items-center justify-center py-8">
                <LoadingSpinner />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Production API Key</h4>
                    <p className="text-sm text-muted-foreground font-mono">
                      {productionKey ? `${productionKey.key_prefix}••••••••` : "No production key"}
                    </p>
                    {productionKey?.expires_at && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Expires: {new Date(productionKey.expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerateKey("production")}
                    disabled={isRegenerating === "production"}
                  >
                    {isRegenerating === "production" ? "Regenerating..." : "Regenerate"}
                  </Button>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <h4 className="font-medium">Test API Key</h4>
                    <p className="text-sm text-muted-foreground font-mono">
                      {testKey ? `${testKey.key_prefix}••••••••` : "No test key"}
                    </p>
                    {testKey?.expires_at && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Expires: {new Date(testKey.expires_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRegenerateKey("test")}
                    disabled={isRegenerating === "test"}
                  >
                    {isRegenerating === "test" ? "Regenerating..." : "Regenerate"}
                  </Button>
                </div>
              </div>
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
    </div>
  );
}
