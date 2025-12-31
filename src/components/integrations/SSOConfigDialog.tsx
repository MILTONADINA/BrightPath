import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

  // Load existing SSO settings
  const { data: ssoSettings, isLoading } = useQuery({
    queryKey: ["sso-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Check for SSO settings table (may not exist yet)
      try {
        const { data, error } = await supabase
          .from("sso_settings")
          .select("*")
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        if (error && error.code !== "PGRST116" && error.code !== "42P01") throw error;
        return data;
      } catch {
        // Table doesn't exist yet
        return null;
      }
    },
    enabled: open && !!profile?.tenant_id,
  });

  // Update form when settings load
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

  // Save OAuth settings mutation
  const saveOAuthMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      // Note: For OAuth providers like Google, Microsoft, etc., Supabase handles the OAuth flow
      // We store configuration for custom OAuth providers or SAML
      const { error } = await supabase
        .from("sso_settings")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            provider_type: "oauth",
            provider: oauthFormData.provider,
            client_id: oauthFormData.client_id.trim() || null,
            client_secret: oauthFormData.client_secret.trim() || null,
            redirect_uri: oauthFormData.redirect_uri.trim() || null,
            is_enabled: oauthFormData.is_enabled,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;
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

  // Save SAML settings mutation
  const saveSAMLMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      let attributeMapping;
      try {
        attributeMapping = JSON.parse(samlFormData.attribute_mapping);
      } catch {
        throw new Error("Invalid JSON in attribute mapping");
      }

      const { error } = await supabase
        .from("sso_settings")
        .upsert(
          {
            tenant_id: profile.tenant_id,
            provider_type: "saml",
            entity_id: samlFormData.entity_id.trim() || null,
            sso_url: samlFormData.sso_url.trim() || null,
            certificate: samlFormData.certificate.trim() || null,
            attribute_mapping: attributeMapping,
            is_enabled: samlFormData.is_enabled,
            updated_at: new Date().toISOString(),
          },
          {
            onConflict: "tenant_id",
          }
        );

      if (error) throw error;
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

  // Test OAuth connection
  const handleTestOAuth = async () => {
    if (oauthFormData.provider === "google" || oauthFormData.provider === "microsoft") {
      // For built-in providers, redirect to OAuth flow
      setIsTesting(true);
      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: oauthFormData.provider as "google" | "microsoft",
          options: {
            redirectTo: `${window.location.origin}/auth/callback`,
            skipBrowserRedirect: false,
          },
        });

        if (error) throw error;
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
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Single Sign-On (SSO) Configuration</DialogTitle>
          <DialogDescription>
            Configure SSO authentication for your organization. Supports OAuth 2.0 and SAML 2.0.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "oauth" | "saml")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="oauth">OAuth 2.0</TabsTrigger>
              <TabsTrigger value="saml">SAML 2.0</TabsTrigger>
            </TabsList>

            <TabsContent value="oauth" className="space-y-6 py-4">
              <Alert>
                <InfoIcon className="h-4 w-4" />
                <AlertDescription>
                  <p className="mb-2">
                    For Google and Microsoft, Supabase handles OAuth automatically. Configure in Supabase Dashboard
                    under Authentication → Providers.
                  </p>
                  <p className="text-sm">
                    Callback URL: <code className="text-xs bg-muted px-1 py-0.5 rounded">{callbackUrl}</code>
                  </p>
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="oauth-provider">OAuth Provider</Label>
                <Select
                  value={oauthFormData.provider}
                  onValueChange={(value) => setOauthFormData({ ...oauthFormData, provider: value })}
                >
                  <SelectTrigger id="oauth-provider">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="google">Google (via Supabase)</SelectItem>
                    <SelectItem value="microsoft">Microsoft (via Supabase)</SelectItem>
                    <SelectItem value="custom">Custom OAuth Provider</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {oauthFormData.provider === "custom" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="oauth-client-id">Client ID *</Label>
                    <Input
                      id="oauth-client-id"
                      value={oauthFormData.client_id}
                      onChange={(e) => setOauthFormData({ ...oauthFormData, client_id: e.target.value })}
                      placeholder="Enter OAuth Client ID"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="oauth-client-secret">Client Secret *</Label>
                    <Input
                      id="oauth-client-secret"
                      type="password"
                      value={oauthFormData.client_secret}
                      onChange={(e) => setOauthFormData({ ...oauthFormData, client_secret: e.target.value })}
                      placeholder="Enter OAuth Client Secret"
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="oauth-redirect-uri">Redirect URI</Label>
                    <Input
                      id="oauth-redirect-uri"
                      value={oauthFormData.redirect_uri}
                      onChange={(e) => setOauthFormData({ ...oauthFormData, redirect_uri: e.target.value })}
                      placeholder={callbackUrl}
                    />
                    <p className="text-xs text-muted-foreground">Leave empty to use default callback URL</p>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable OAuth SSO</Label>
                  <p className="text-sm text-muted-foreground">Enable OAuth-based single sign-on</p>
                </div>
                <Switch
                  checked={oauthFormData.is_enabled}
                  onCheckedChange={(checked) => setOauthFormData({ ...oauthFormData, is_enabled: checked })}
                />
              </div>

              {oauthFormData.is_enabled && (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    OAuth SSO is enabled. Users will see OAuth login options on the login page.
                  </AlertDescription>
                </Alert>
              )}
            </TabsContent>

            <TabsContent value="saml" className="space-y-6 py-4">
              <Alert>
                <InfoIcon className="h-4 w-4" />
                <AlertDescription>
                  <p className="mb-2">
                    Configure SAML 2.0 authentication. You'll need your Identity Provider's metadata or configuration
                    details.
                  </p>
                  <a
                    href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline text-sm inline-flex items-center gap-1"
                  >
                    View SAML Documentation <OpenInNewIcon className="h-3 w-3" />
                  </a>
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="saml-entity-id">Entity ID *</Label>
                <Input
                  id="saml-entity-id"
                  value={samlFormData.entity_id}
                  onChange={(e) => setSamlFormData({ ...samlFormData, entity_id: e.target.value })}
                  placeholder="https://your-idp.com/entity"
                  required
                />
                <p className="text-xs text-muted-foreground">Your Identity Provider's Entity ID</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="saml-sso-url">SSO URL *</Label>
                <Input
                  id="saml-sso-url"
                  value={samlFormData.sso_url}
                  onChange={(e) => setSamlFormData({ ...samlFormData, sso_url: e.target.value })}
                  placeholder="https://your-idp.com/sso"
                  required
                />
                <p className="text-xs text-muted-foreground">Single Sign-On URL from your Identity Provider</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="saml-certificate">X.509 Certificate *</Label>
                <Textarea
                  id="saml-certificate"
                  value={samlFormData.certificate}
                  onChange={(e) => setSamlFormData({ ...samlFormData, certificate: e.target.value })}
                  placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                  rows={6}
                  required
                />
                <p className="text-xs text-muted-foreground">Public certificate from your Identity Provider</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="saml-attribute-mapping">Attribute Mapping (JSON)</Label>
                <Textarea
                  id="saml-attribute-mapping"
                  value={samlFormData.attribute_mapping}
                  onChange={(e) => setSamlFormData({ ...samlFormData, attribute_mapping: e.target.value })}
                  rows={8}
                />
                <p className="text-xs text-muted-foreground">
                  Map SAML attributes to user profile fields (JSON format)
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable SAML SSO</Label>
                  <p className="text-sm text-muted-foreground">Enable SAML-based single sign-on</p>
                </div>
                <Switch
                  checked={samlFormData.is_enabled}
                  onCheckedChange={(checked) => setSamlFormData({ ...samlFormData, is_enabled: checked })}
                />
              </div>

              {samlFormData.is_enabled && (
                <Alert>
                  <ErrorIcon className="h-4 w-4" />
                  <AlertDescription>
                    SAML SSO is enabled. Users will see SAML login option on the login page.
                  </AlertDescription>
                </Alert>
              )}
            </TabsContent>
          </Tabs>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {activeTab === "oauth" && (
            <>
              {(oauthFormData.provider === "google" || oauthFormData.provider === "microsoft") && (
                <Button variant="outline" onClick={handleTestOAuth} disabled={isTesting}>
                  {isTesting ? (
                    <>
                      <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <CheckCircleIcon className="mr-2 h-4 w-4" />
                      Test Connection
                    </>
                  )}
                </Button>
              )}
              <Button
                onClick={() => saveOAuthMutation.mutate()}
                disabled={saveOAuthMutation.isPending || (oauthFormData.provider === "custom" && (!oauthFormData.client_id || !oauthFormData.client_secret))}
              >
                {saveOAuthMutation.isPending ? (
                  <>
                    <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save OAuth Configuration"
                )}
              </Button>
            </>
          )}
          {activeTab === "saml" && (
            <Button
              onClick={() => saveSAMLMutation.mutate()}
              disabled={saveSAMLMutation.isPending || !samlFormData.entity_id || !samlFormData.sso_url || !samlFormData.certificate}
            >
              {saveSAMLMutation.isPending ? (
                <>
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save SAML Configuration"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

