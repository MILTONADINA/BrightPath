import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { signInWithOAuth } from "@/lib/services/authService";
import { fetchSsoSettings, upsertSsoSettings } from "@/lib/api/settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Box } from "@mui/material";
import { OAuthTabContent } from "./OAuthTabContent";
import { SAMLTabContent } from "./SAMLTabContent";

interface SSOConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SSOConfigDialog({ open, onOpenChange }: SSOConfigDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isTesting, setIsTesting] = useState(false);
  const [activeTab, setActiveTab] = useState<"oauth" | "saml">("oauth");

  const [oauthFormData, setOauthFormData] = useState({
    provider: "google",
    client_id: "",
    client_secret: "",
    redirect_uri: "",
    is_enabled: false,
  });

  const [samlFormData, setSamlFormData] = useState({
    entity_id: "",
    sso_url: "",
    certificate: "",
    attribute_mapping: JSON.stringify(
      {
        email: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
        name: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name",
        first_name: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname",
        last_name: "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname",
      },
      null,
      2
    ),
    is_enabled: false,
  });

  const { data: ssoSettings, isLoading } = useQuery({
    queryKey: ["sso-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await fetchSsoSettings();
    },
    enabled: open && !!profile?.tenant_id,
  });

  useEffect(() => {
    if (ssoSettings) {
      if (ssoSettings.provider_type === "oauth") {
        setOauthFormData({
          provider: ssoSettings.provider || "google",
          client_id: ssoSettings.client_id || "",
          client_secret: ssoSettings.client_secret || "",
          redirect_uri: ssoSettings.redirect_uri || "",
          is_enabled: ssoSettings.is_enabled ?? false,
        });
        setActiveTab("oauth");
      } else if (ssoSettings.provider_type === "saml") {
        setSamlFormData({
          entity_id: ssoSettings.entity_id || "",
          sso_url: ssoSettings.sso_url || "",
          certificate: ssoSettings.certificate || "",
          attribute_mapping: ssoSettings.attribute_mapping
            ? JSON.stringify(ssoSettings.attribute_mapping, null, 2)
            : "{}",
          is_enabled: ssoSettings.is_enabled ?? false,
        });
        setActiveTab("saml");
      }
    }
  }, [ssoSettings]);

  const saveOAuthMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("Tenant information not found");
      await upsertSsoSettings({
        tenant_id: profile.tenant_id,
        provider_type: "oauth",
        provider: oauthFormData.provider,
        client_id: oauthFormData.client_id.trim() || undefined,
        client_secret: oauthFormData.client_secret.trim() || undefined,
        redirect_uri: oauthFormData.redirect_uri.trim() || undefined,
        is_enabled: oauthFormData.is_enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sso-settings"] });
      toast.success("OAuth SSO settings saved successfully");
      onOpenChange(false);
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save OAuth SSO settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const saveSAMLMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("Tenant information not found");
      let attributeMapping;
      try { attributeMapping = JSON.parse(samlFormData.attribute_mapping); }
      catch { throw new Error("Invalid JSON in attribute mapping"); }
      await upsertSsoSettings({
        tenant_id: profile.tenant_id,
        provider_type: "saml",
        entity_id: samlFormData.entity_id.trim() || undefined,
        sso_url: samlFormData.sso_url.trim() || undefined,
        certificate: samlFormData.certificate.trim() || undefined,
        attribute_mapping: attributeMapping,
        is_enabled: samlFormData.is_enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sso-settings"] });
      toast.success("SAML SSO settings saved successfully");
      onOpenChange(false);
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to save SAML SSO settings:", error);
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleTestOAuth = async () => {
    if (oauthFormData.provider === "google" || oauthFormData.provider === "azure") {
      setIsTesting(true);
      try {
        await signInWithOAuth(
          oauthFormData.provider as "google" | "azure",
          { redirectTo: `${window.location.origin}/auth/callback` }
        );
        toast.success("Redirecting to OAuth provider...");
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Connection test failed";
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("OAuth connection test error:", error);
        toast.error(`Connection test failed: ${errorMessage}`);
      } finally {
        setIsTesting(false);
      }
    } else {
      toast.info("Custom OAuth provider testing requires API integration");
    }
  };

  const SUPABASE_URL = (typeof Deno !== "undefined" && Deno.env?.get("SUPABASE_URL")) || import.meta.env.VITE_SUPABASE_URL || "";
  const callbackUrl = `${SUPABASE_URL.replace('/rest/v1', '')}/auth/v1/callback`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '700px' }, maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Single Sign-On (SSO) Configuration</DialogTitle>
          <DialogDescription>
            Configure SSO authentication for your organization. Supports OAuth 2.0 and SAML 2.0.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : (
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "oauth" | "saml")}>
            <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <TabsTrigger value="oauth">OAuth 2.0</TabsTrigger>
              <TabsTrigger value="saml">SAML 2.0</TabsTrigger>
            </TabsList>
            <TabsContent value="oauth" sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
              <OAuthTabContent formData={oauthFormData} onChange={setOauthFormData} callbackUrl={callbackUrl} />
            </TabsContent>
            <TabsContent value="saml" sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
              <SAMLTabContent formData={samlFormData} onChange={setSamlFormData} />
            </TabsContent>
          </Tabs>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          {activeTab === "oauth" && (
            <>
              {(oauthFormData.provider === "google" || oauthFormData.provider === "microsoft") && (
                <Button variant="outline" onClick={handleTestOAuth} disabled={isTesting}>
                  {isTesting ? (
                    <><CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />Testing...</>
                  ) : (
                    <><CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />Test Connection</>
                  )}
                </Button>
              )}
              <Button
                onClick={() => saveOAuthMutation.mutate()}
                disabled={saveOAuthMutation.isPending || (oauthFormData.provider === "custom" && (!oauthFormData.client_id || !oauthFormData.client_secret))}
              >
                {saveOAuthMutation.isPending ? (
                  <><CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />Saving...</>
                ) : "Save OAuth Configuration"}
              </Button>
            </>
          )}
          {activeTab === "saml" && (
            <Button
              onClick={() => saveSAMLMutation.mutate()}
              disabled={saveSAMLMutation.isPending || !samlFormData.entity_id || !samlFormData.sso_url || !samlFormData.certificate}
            >
              {saveSAMLMutation.isPending ? (
                <><CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />Saving...</>
              ) : "Save SAML Configuration"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
