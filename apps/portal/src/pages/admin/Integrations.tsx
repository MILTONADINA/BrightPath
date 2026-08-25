/**
 * Integrations
 * Configure M-Pesa, WhatsApp, SMS, Email, SSO
 */

import { useState, useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import CancelIcon from "@mui/icons-material/Cancel";
import ChatIcon from "@mui/icons-material/Chat";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import MailIcon from "@mui/icons-material/Mail";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexts/AuthContext";
import { useAPIKeys } from "@/hooks/useAPIKeys";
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
import { MpesaConfigCard, MpesaFormState } from "./IntegrationsMpesaConfig";
import { ApiKeysCard } from "./IntegrationsApiKeys";
import { APIKeySecretDialog } from "@/components/integrations/APIKeySecretDialog";
import type { APIKeyCreateResponse } from "@/lib/api/sessions";
import {
  EMAIL_INTEGRATION_AVAILABLE,
  SSO_INTEGRATION_AVAILABLE,
  fetchWhatsappSettings,
} from "@/lib/api/settings/integrations";

export default function Integrations() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const mpesaConfigRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const [isRegenerating, setIsRegenerating] = useState<string | null>(null);
  const [issuedAPIKey, setIssuedAPIKey] = useState<APIKeyCreateResponse | null>(null);
  const [smsDialogOpen, setSmsDialogOpen] = useState(false);
  const [whatsappDialogOpen, setWhatsappDialogOpen] = useState(false);
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  const [mpesaForm, setMpesaForm] = useState<MpesaFormState>({
    shortcode: "", consumer_key: "", consumer_secret: "", passkey: "", is_sandbox: true, is_enabled: false,
  });

  const { data: mpesaSettings, isLoading: isLoadingMpesa, error: mpesaError, refetch: refetchMpesa } = useMpesaSettings();
  const {
    data: whatsappSettings,
    isLoading: isLoadingWhatsapp,
    error: whatsappError,
    refetch: refetchWhatsapp,
  } = useQuery({
    queryKey: ["whatsapp-config", profile?.tenant_id],
    queryFn: fetchWhatsappSettings,
    enabled: Boolean(profile?.tenant_id),
  });

  useEffect(() => {
    if (mpesaSettings) {
      // Backend safe-view (R11-10) returns only non-secret fields + is_configured;
      // consumer_secret/passkey are never returned, so leave the secret inputs blank
      // (preserve-on-empty on save).
      // is_enabled MUST mirror the server's own enablement flag, never
      // is_configured: holding credentials is not the same as accepting charges.
      // Seeding the switch from is_configured made every save of an intentionally
      // disabled gateway re-POST is_enabled:true and silently switch live
      // collection back on.
      setMpesaForm({
        shortcode: mpesaSettings.shortcode || "",
        consumer_key: mpesaSettings.consumer_key || "",
        consumer_secret: "",
        passkey: "",
        is_sandbox: mpesaSettings.environment === 'sandbox',
        is_enabled: !!mpesaSettings.is_enabled,
      });
    }
  }, [mpesaSettings]);

  const {
    apiKeys,
    isLoading: isLoadingAPIKeys,
    error: apiKeysError,
    refetch: refetchApiKeys,
    enforcement: apiKeyEnforcement,
    issuanceAvailable: apiKeyIssuanceAvailable,
    createAPIKey,
    revokeAPIKey,
  } = useAPIKeys();
  const testConnectionMutation = useTestMpesaConnection();
  const saveMpesaMutation = useSaveMpesaSettings();

  // Secrets are write-only, so an already-configured tenant ALWAYS has blank
  // secret inputs. Gating controls on those blanks made "Test Connection" and
  // "Enable M-Pesa Payments" permanently unusable for exactly the tenants that
  // are live — the backend tests/charges with the STORED credentials.
  const mpesaConfigured = !!mpesaSettings?.is_configured;

  const handleTestConnection = () => {
    if (!mpesaConfigured && (!mpesaForm.shortcode || !mpesaForm.consumer_key || !mpesaForm.consumer_secret)) {
      toast.error("Please fill in all required M-Pesa credentials"); return;
    }
    testConnectionMutation.mutate({ shortcode: mpesaForm.shortcode, consumer_key: mpesaForm.consumer_key, consumer_secret: mpesaForm.consumer_secret, is_sandbox: mpesaForm.is_sandbox });
  };

  const handleSaveConfiguration = () => {
    // When already configured, secrets are preserve-on-empty (the backend never
    // returns them), so only require them on first-time setup.
    const secretsRequired = !mpesaSettings?.is_configured;
    if (
      !mpesaForm.shortcode ||
      !mpesaForm.consumer_key ||
      (secretsRequired && (!mpesaForm.consumer_secret || !mpesaForm.passkey))
    ) {
      toast.error("Please fill in all required fields"); return;
    }
    saveMpesaMutation.mutate({ formData: mpesaForm, existingId: mpesaSettings?.id });
  };

  const handleRegenerateKey = async (keyType: "production" | "test") => {
    if (!profile?.tenant_id) { toast.error("Tenant information not found"); return; }
    if (!apiKeyIssuanceAvailable) {
      toast.error("API-key issuance is unavailable until request authentication is implemented");
      return;
    }
    setIsRegenerating(keyType);
    try {
      const productionKey = apiKeys?.find((k) => k.name.toLowerCase().includes("production") && k.is_active);
      const testKey = apiKeys?.find((k) => k.name.toLowerCase().includes("test") && k.is_active);
      const existingKey = keyType === "production" ? productionKey : testKey;
      if (existingKey) await revokeAPIKey(existingKey.id);
      const issued = await createAPIKey({ name: `${keyType === "production" ? "Production" : "Test"} API Key`, permissions: ["read", "write"], rate_limit: 1000 });
      setIssuedAPIKey(issued);
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    } catch (error) {
      prodConsole.error("API Key regeneration error", error);
    } finally {
      setIsRegenerating(null);
    }
  };

  // R48-04: Email & SSO have no backend routes yet, so their cards/dialogs are
  // honestly degraded (disabled + "coming soon") instead of advertising a fake
  // 'active' status and firing Save/Test POSTs that always 404.
  // 'active' must mean a charge would actually go through. Charge initiation
  // refuses a gateway whose canonical row is not enabled, so a configured but
  // switched-off gateway is its OWN state ('disabled') — reporting it as Active
  // told admins collection worked while every STK push returned failed.
  const mpesaStatus = !mpesaConfigured
    ? 'inactive'
    : mpesaSettings?.is_enabled
      ? 'active'
      : 'disabled';
  const whatsappStatus = isLoadingWhatsapp
    ? 'loading'
    : !whatsappSettings?.is_configured
      ? 'inactive'
      : whatsappSettings.is_active
        ? 'active'
        : 'disabled';

  const integrations = [
    { id: 'mpesa', name: 'M-Pesa', description: 'Accept fee payments via M-Pesa', icon: SmartphoneIcon, status: mpesaStatus, comingSoon: false },
    { id: 'whatsapp', name: 'WhatsApp Business', description: 'Send messages via WhatsApp', icon: ChatIcon, status: whatsappStatus, comingSoon: false },
    { id: 'sms', name: 'SMS Gateway', description: 'Send SMS notifications', icon: SmartphoneIcon, status: 'inactive', comingSoon: false },
    { id: 'email', name: 'Email Service', description: 'Send email notifications', icon: MailIcon, status: 'inactive', comingSoon: !EMAIL_INTEGRATION_AVAILABLE },
    { id: 'sso', name: 'Single Sign-On', description: 'Enable SSO authentication', icon: VpnKeyIcon, status: 'inactive', comingSoon: !SSO_INTEGRATION_AVAILABLE },
  ];

  // INV-TRUTH-001: an M-Pesa settings outage is not proof that payments are
  // inactive, and must precede status badges and the configuration form.
  if (mpesaError) return <ErrorState error={mpesaError} title="M-Pesa settings unavailable" retry={() => void refetchMpesa()} />;
  if (whatsappError) return <ErrorState error={whatsappError} title="WhatsApp settings unavailable" retry={() => void refetchWhatsapp()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Integrations" description="Configure payment rails, messaging, and authentication" />

      <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        {integrations.map((integration) => {
          const Icon = integration.icon;
          const isActive = integration.status === 'active';
          const isDisabled = integration.status === 'disabled';
          const isChecking = integration.status === 'loading';
          const comingSoon = integration.comingSoon;
          return (
            <Card key={integration.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Box sx={{ p: 1, borderRadius: '8px', bgcolor: 'action.selected' }}><Icon sx={{ height: 20, width: 20 }} /></Box>
                    <Box><CardTitle sx={{ fontSize: '1.125rem' }}>{integration.name}</CardTitle><CardDescription>{integration.description}</CardDescription></Box>
                  </Box>
                  <Badge variant={isActive && !comingSoon ? 'default' : 'outline'}>
                    {comingSoon ? 'Coming soon'
                      : isActive ? (<><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Active</>)
                      : isChecking ? 'Checking…'
                      : isDisabled ? (<><CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />{integration.id === 'mpesa' ? 'Payments off' : 'Disabled'}</>)
                      : (<><CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />Inactive</>)}
                  </Badge>
                </Box>
              </CardHeader>
              <CardContent>
                <Button variant={isActive ? 'outline' : 'default'} sx={{ width: '100%' }} disabled={comingSoon || isChecking} onClick={() => {
                  if (comingSoon) { toast.info(t("integrations.configurationComingSoon", { name: integration.name })); return; }
                  if (integration.id === 'mpesa') mpesaConfigRef.current?.scrollIntoView({ behavior: 'smooth' });
                  else if (integration.id === 'sms') setSmsDialogOpen(true);
                  else if (integration.id === 'whatsapp') setWhatsappDialogOpen(true);
                  else if (integration.id === 'sso') setSsoDialogOpen(true);
                  else if (integration.id === 'email') setEmailDialogOpen(true);
                  else toast.info(t("integrations.configurationComingSoon", { name: integration.name }));
                }}>
                  {comingSoon ? 'Coming soon' : isChecking ? 'Checking…' : (isActive || isDisabled) ? 'Configure' : 'Set Up'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </Box>

      <MpesaConfigCard
        configRef={mpesaConfigRef}
        mpesaForm={mpesaForm}
        onFormChange={setMpesaForm}
        isConfigured={mpesaConfigured}
        isLoading={isLoadingMpesa}
        isTestingConnection={testConnectionMutation.isPending}
        isSaving={saveMpesaMutation.isPending}
        onTestConnection={handleTestConnection}
        onSaveConfiguration={handleSaveConfiguration}
      />

      {/* INV-TRUTH-001: a non-404 API-key read failure is not proof that this
          tenant owns no keys. Keep the explicit backend-not-built 404
          compatibility in fetchAPIKeys, but distinguish every real outage. */}
      {apiKeysError ? (
        <ErrorState
          error={apiKeysError}
          title="API keys unavailable"
          retry={() => void refetchApiKeys()}
        />
      ) : (
        <ApiKeysCard
          apiKeys={apiKeys}
          isLoading={isLoadingAPIKeys}
          isRegenerating={isRegenerating}
          issuanceAvailable={apiKeyIssuanceAvailable}
          enforcementNotes={apiKeyEnforcement?.notes}
          onRegenerateKey={handleRegenerateKey}
        />
      )}

      <SMSConfigDialog open={smsDialogOpen} onOpenChange={setSmsDialogOpen} />
      <WhatsAppConfigDialog open={whatsappDialogOpen} onOpenChange={setWhatsappDialogOpen} />
      <SSOConfigDialog open={ssoDialogOpen} onOpenChange={setSsoDialogOpen} />
      <EmailConfigDialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen} />
      <APIKeySecretDialog issued={issuedAPIKey} onClose={() => setIssuedAPIKey(null)} />
    </Box>
  );
}
