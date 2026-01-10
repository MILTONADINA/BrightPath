/**
 * White-Label Settings
 * Platform Admin - Customize branding per tenant
 */

import { useState, useEffect } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import BrandingWatermarkIcon from "@mui/icons-material/BrandingWatermark";
import PaletteIcon from "@mui/icons-material/Palette";
import ImageIcon from "@mui/icons-material/Image";
import LanguageIcon from "@mui/icons-material/Language";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";

interface WhiteLabelConfig {
  platform_name: string;
  platform_tagline: string;
  logo_url?: string;
  favicon_url?: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  enable_custom_domains: boolean;
  default_domain: string;
  footer_text: string;
  support_email: string;
  support_phone: string;
  privacy_policy_url?: string;
  terms_url?: string;
  custom_css?: string;
}

const DEFAULT_CONFIG: WhiteLabelConfig = {
  platform_name: "BrightPath",
  platform_tagline: "Education Management for Africa",
  primary_color: "#6366f1",
  secondary_color: "#a855f7",
  accent_color: "#22c55e",
  enable_custom_domains: true,
  default_domain: "brightpath.edu",
  footer_text: "© 2026 BrightPath. All rights reserved.",
  support_email: "support@brightpath.edu",
  support_phone: "+254 700 000 000",
};

export default function WhiteLabelSettings() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();
  const [config, setConfig] = useState<WhiteLabelConfig>(DEFAULT_CONFIG);

  // Use hooks instead of inline Supabase calls
  const { data: savedConfig, isLoading, error: savedConfigError } = usePlatformSettingsValue<WhiteLabelConfig>("whitelabel");
  const saveMutation = useSavePlatformSettingsValue();

  const handleSave = () => {
    saveMutation.mutate({ key: "whitelabel", value: config }, {
      onSuccess: () => toast({ title: "White-label settings saved" }),
    });
  };

  // Set config when loaded
  useEffect(() => {
    if (savedConfig) {
      setConfig(savedConfig);
    }
  }, [savedConfig]);


  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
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
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">White-Label Settings</h1>
            <p className="text-muted-foreground">
              Customize platform branding and appearance
            </p>
          </div>
          <Button onClick={handleSave} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
            Save Changes
          </Button>
        </div>

        <Tabs defaultValue="branding" className="space-y-4">
          <TabsList>
            <TabsTrigger value="branding">Branding</TabsTrigger>
            <TabsTrigger value="colors">Colors</TabsTrigger>
            <TabsTrigger value="domains">Domains</TabsTrigger>
            <TabsTrigger value="legal">Legal</TabsTrigger>
          </TabsList>

          {/* Branding */}
          <TabsContent value="branding">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BrandingWatermarkIcon className="h-5 w-5" />
                  Platform Branding
                </CardTitle>
                <CardDescription>Basic branding and identity settings</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Platform Name</Label>
                    <Input
                      value={config.platform_name}
                      onChange={(e) => setConfig({ ...config, platform_name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Tagline</Label>
                    <Input
                      value={config.platform_tagline}
                      onChange={(e) => setConfig({ ...config, platform_tagline: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Logo URL</Label>
                    <Input
                      value={config.logo_url || ""}
                      onChange={(e) => setConfig({ ...config, logo_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Favicon URL</Label>
                    <Input
                      value={config.favicon_url || ""}
                      onChange={(e) => setConfig({ ...config, favicon_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Support Email</Label>
                    <Input
                      type="email"
                      value={config.support_email}
                      onChange={(e) => setConfig({ ...config, support_email: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Support Phone</Label>
                    <Input
                      value={config.support_phone}
                      onChange={(e) => setConfig({ ...config, support_phone: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Footer Text</Label>
                  <Input
                    value={config.footer_text}
                    onChange={(e) => setConfig({ ...config, footer_text: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Colors */}
          <TabsContent value="colors">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PaletteIcon className="h-5 w-5" />
                  Color Scheme
                </CardTitle>
                <CardDescription>Customize the platform color palette</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Primary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={config.primary_color}
                        onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                        className="w-12 h-10 p-1 cursor-pointer"
                        aria-label="Primary color picker"
                      />
                      <Input
                        value={config.primary_color}
                        onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                        className="flex-1"
                        aria-label="Primary color hex value"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Secondary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={config.secondary_color}
                        onChange={(e) => setConfig({ ...config, secondary_color: e.target.value })}
                        className="w-12 h-10 p-1 cursor-pointer"
                        aria-label="Secondary color picker"
                      />
                      <Input
                        value={config.secondary_color}
                        onChange={(e) => setConfig({ ...config, secondary_color: e.target.value })}
                        className="flex-1"
                        aria-label="Secondary color hex value"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Accent Color</Label>
                    <div className="flex gap-2">
                      <Input
                        type="color"
                        value={config.accent_color}
                        onChange={(e) => setConfig({ ...config, accent_color: e.target.value })}
                        className="w-12 h-10 p-1 cursor-pointer"
                        aria-label="Accent color picker"
                      />
                      <Input
                        value={config.accent_color}
                        onChange={(e) => setConfig({ ...config, accent_color: e.target.value })}
                        className="flex-1"
                        aria-label="Accent color hex value"
                      />
                    </div>
                  </div>
                </div>

                {/* Preview */}
                <div className="p-4 border rounded-lg space-y-2">
                  <p className="text-sm text-muted-foreground mb-4">Preview</p>
                  <div className="flex gap-4">
                    <div
                      className="w-20 h-20 rounded-lg flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: config.primary_color }}
                    >
                      Primary
                    </div>
                    <div
                      className="w-20 h-20 rounded-lg flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: config.secondary_color }}
                    >
                      Secondary
                    </div>
                    <div
                      className="w-20 h-20 rounded-lg flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: config.accent_color }}
                    >
                      Accent
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="custom-css">Custom CSS (optional)</Label>
                  <textarea
                    id="custom-css"
                    aria-label="Custom CSS"
                    className="w-full h-32 p-3 border rounded-lg font-mono text-sm"
                    placeholder="/* Add custom CSS here */"
                    value={config.custom_css || ""}
                    onChange={(e) => setConfig({ ...config, custom_css: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Domains */}
          <TabsContent value="domains">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LanguageIcon className="h-5 w-5" />
                  Domain Settings
                </CardTitle>
                <CardDescription>Configure custom domains for tenants</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <Switch
                    checked={config.enable_custom_domains}
                    onCheckedChange={(v) => setConfig({ ...config, enable_custom_domains: v })}
                  />
                  <Label>Enable custom domains for tenants</Label>
                </div>

                <div className="space-y-2">
                  <Label>Default Domain</Label>
                  <Input
                    value={config.default_domain}
                    onChange={(e) => setConfig({ ...config, default_domain: e.target.value })}
                    placeholder="brightpath.edu"
                  />
                  <p className="text-xs text-muted-foreground">
                    Tenants will be accessible at: tenant-slug.{config.default_domain}
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Legal */}
          <TabsContent value="legal">
            <Card>
              <CardHeader>
                <CardTitle>Legal Documents</CardTitle>
                <CardDescription>Links to legal documents</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Privacy Policy URL</Label>
                  <Input
                    value={config.privacy_policy_url || ""}
                    onChange={(e) => setConfig({ ...config, privacy_policy_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Terms of Service URL</Label>
                  <Input
                    value={config.terms_url || ""}
                    onChange={(e) => setConfig({ ...config, terms_url: e.target.value })}
                    placeholder="https://..."
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
