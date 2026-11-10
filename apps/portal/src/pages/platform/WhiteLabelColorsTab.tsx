/**
 * White-Label Colors Tab
 * Color scheme customization for the platform
 */

import PaletteIcon from "@mui/icons-material/Palette";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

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

interface WhiteLabelColorsTabProps {
  config: WhiteLabelConfig;
  onChange: (config: WhiteLabelConfig) => void;
}

export function WhiteLabelColorsTab({ config, onChange }: WhiteLabelColorsTabProps) {
  const pickerValue = (value: string) =>
    /^#[0-9a-f]{6}$/i.test(value) ? value : "#000000";
  return (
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
                value={pickerValue(config.primary_color)}
                onChange={(e) => onChange({ ...config, primary_color: e.target.value })}
                sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                aria-label="Primary color picker"
              />
              <Input
                value={config.primary_color}
                onChange={(e) => onChange({ ...config, primary_color: e.target.value })}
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
                value={pickerValue(config.secondary_color)}
                onChange={(e) => onChange({ ...config, secondary_color: e.target.value })}
                sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                aria-label="Secondary color picker"
              />
              <Input
                value={config.secondary_color}
                onChange={(e) => onChange({ ...config, secondary_color: e.target.value })}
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
                value={pickerValue(config.accent_color)}
                onChange={(e) => onChange({ ...config, accent_color: e.target.value })}
                sx={{ width: 48, height: 40, p: 0.5, cursor: 'pointer' }}
                aria-label="Accent color picker"
              />
              <Input
                value={config.accent_color}
                onChange={(e) => onChange({ ...config, accent_color: e.target.value })}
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
            <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, bgcolor: config.primary_color }}>
              Primary
            </Box>
            <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, bgcolor: config.secondary_color }}>
              Secondary
            </Box>
            <Box sx={{ width: '80px', height: '80px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, bgcolor: config.accent_color }}>
              Accent
            </Box>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="custom-css">Custom CSS (optional)</Label>
          <Box component="textarea"
            id="custom-css"
            aria-label="Custom CSS"
            sx={{ width: '100%', height: 128, p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, fontFamily: 'monospace', fontSize: '0.875rem' }}
            placeholder="/* Add custom CSS here */"
            value={config.custom_css || ""}
            onChange={(e) => onChange({ ...config, custom_css: e.target.value })}
          />
        </Box>
      </CardContent>
    </Card>
  );
}
