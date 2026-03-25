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
import Box from "@mui/material/Box";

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
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>White-Label Settings</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Customize platform branding and appearance
            </Box>
          </div>
          <Button onClick={handleSave} disabled={saveMutation.isPending}>
            {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
            Save Changes
          </Button>
        </Box>

        <Tabs defaultValue="branding" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BrandingWatermarkIcon sx={{ height: 20, width: 20 }} />
                  Platform Branding
                </CardTitle>
                <CardDescription>Basic branding and identity settings</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Platform Name</Label>
                    <Input
                      value={config.platform_name}
                      onChange={(e) => setConfig({ ...config, platform_name: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Tagline</Label>
                    <Input
                      value={config.platform_tagline}
                      onChange={(e) => setConfig({ ...config, platform_tagline: e.target.value })}
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Logo URL</Label>
                    <Input
                      value={config.logo_url || ""}
                      onChange={(e) => setConfig({ ...config, logo_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Favicon URL</Label>
                    <Input
                      value={config.favicon_url || ""}
                      onChange={(e) => setConfig({ ...config, favicon_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Support Email</Label>
                    <Input
                      type="email"
                      value={config.support_email}
                      onChange={(e) => setConfig({ ...config, support_email: e.target.value })}
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Support Phone</Label>
                    <Input
                      value={config.support_phone}
                      onChange={(e) => setConfig({ ...config, support_phone: e.target.value })}
                    />
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Footer Text</Label>
                  <Input
                    value={config.footer_text}
                    onChange={(e) => setConfig({ ...config, footer_text: e.target.value })}
                  />
                </Box>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Colors */}
          <TabsContent value="colors">
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <PaletteIcon sx={{ height: 20, width: 20 }} />
                  Color Scheme
                </CardTitle>
                <CardDescription>Customize the platform color palette</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Primary Color</Label>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Input
                        type="color"
                        value={config.primary_color}
                        onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                        sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                        aria-label="Primary color picker"
                      />
                      <Input
                        value={config.primary_color}
                        onChange={(e) => setConfig({ ...config, primary_color: e.target.value })}
                        sx={{ flex: 1 }}
                        aria-label="Primary color hex value"
                      />
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Secondary Color</Label>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Input
                        type="color"
                        value={config.secondary_color}
                        onChange={(e) => setConfig({ ...config, secondary_color: e.target.value })}
                        sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                        aria-label="Secondary color picker"
                      />
                      <Input
                        value={config.secondary_color}
                        onChange={(e) => setConfig({ ...config, secondary_color: e.target.value })}
                        sx={{ flex: 1 }}
                        aria-label="Secondary color hex value"
                      />
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Accent Color</Label>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Input
                        type="color"
                        value={config.accent_color}
                        onChange={(e) => setConfig({ ...config, accent_color: e.target.value })}
                        sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                        aria-label="Accent color picker"
                      />
                      <Input
                        value={config.accent_color}
                        onChange={(e) => setConfig({ ...config, accent_color: e.target.value })}
                        sx={{ flex: 1 }}
                        aria-label="Accent color hex value"
                      />
                    </Box>
                  </Box>
                </Box>

                {/* Preview */}
                <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>Preview</Box>
                  <Box sx={{ display: 'flex', gap: 2 }}>
                    <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700 }}
                      style={{ backgroundColor: config.primary_color }}
                    >
                      Primary
                    </Box>
                    <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700 }}
                      style={{ backgroundColor: config.secondary_color }}
                    >
                      Secondary
                    </Box>
                    <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700 }}
                      style={{ backgroundColor: config.accent_color }}
                    >
                      Accent
                    </Box>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="custom-css">Custom CSS (optional)</Label>
                  <textarea
                    id="custom-css"
                    aria-label="Custom CSS"
                    sx={{ width: '100%', height: 128, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, fontFamily: 'monospace', fontSize: '0.875rem' }}
                    placeholder="/* Add custom CSS here */"
                    value={config.custom_css || ""}
                    onChange={(e) => setConfig({ ...config, custom_css: e.target.value })}
                  />
                </Box>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Domains */}
          <TabsContent value="domains">
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <LanguageIcon sx={{ height: 20, width: 20 }} />
                  Domain Settings
                </CardTitle>
                <CardDescription>Configure custom domains for tenants</CardDescription>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                  <Switch
                    checked={config.enable_custom_domains}
                    onCheckedChange={(v) => setConfig({ ...config, enable_custom_domains: v })}
                  />
                  <Label>Enable custom domains for tenants</Label>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Default Domain</Label>
                  <Input
                    value={config.default_domain}
                    onChange={(e) => setConfig({ ...config, default_domain: e.target.value })}
                    placeholder="brightpath.edu"
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Tenants will be accessible at: tenant-slug.{config.default_domain}
                  </Box>
                </Box>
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
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Privacy Policy URL</Label>
                  <Input
                    value={config.privacy_policy_url || ""}
                    onChange={(e) => setConfig({ ...config, privacy_policy_url: e.target.value })}
                    placeholder="https://..."
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Terms of Service URL</Label>
                  <Input
                    value={config.terms_url || ""}
                    onChange={(e) => setConfig({ ...config, terms_url: e.target.value })}
                    placeholder="https://..."
                  />
                </Box>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
