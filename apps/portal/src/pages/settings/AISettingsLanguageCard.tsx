/**
 * AI Settings - Language Preferences & Available Features
 */

import TranslateIcon from "@mui/icons-material/Translate";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Box from "@mui/material/Box";

interface AIFeature {
  feature_id: string;
  label: string;
  description?: string;
  processing?: string;
}

interface AISettingsLanguageCardProps {
  settings: Record<string, unknown> | null;
  onLanguageChange: (key: string, value: string) => void;
  aiFeatures: AIFeature[];
}

export function AISettingsLanguageCard({ settings, onLanguageChange, aiFeatures }: AISettingsLanguageCardProps) {
  return (
    <>
      {/* Language Settings */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TranslateIcon sx={{ height: 20, width: 20 }} />
            Language Preferences
          </CardTitle>
          <CardDescription>
            Configure default languages for speech features
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="tts-lang">Text-to-Speech Language</Label>
            <Select
              value={(settings as { default_tts_language?: string | null })?.default_tts_language || "en-US"}
              onValueChange={(value) => onLanguageChange("default_tts_language", value)}
            >
              <SelectTrigger id="tts-lang">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="es-ES">Spanish</SelectItem>
                <SelectItem value="fr-FR">French</SelectItem>
                <SelectItem value="de-DE">German</SelectItem>
                <SelectItem value="sw-KE">Swahili</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="stt-lang">Speech-to-Text Language</Label>
            <Select
              value={(settings as { default_stt_language?: string | null })?.default_stt_language || "en-US"}
              onValueChange={(value) => onLanguageChange("default_stt_language", value)}
            >
              <SelectTrigger id="stt-lang">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en-US">English (US)</SelectItem>
                <SelectItem value="en-GB">English (UK)</SelectItem>
                <SelectItem value="es-ES">Spanish</SelectItem>
                <SelectItem value="fr-FR">French</SelectItem>
                <SelectItem value="de-DE">German</SelectItem>
                <SelectItem value="sw-KE">Swahili</SelectItem>
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Available Features List */}
      <Card>
        <CardHeader>
          <CardTitle>Available AI Features</CardTitle>
          <CardDescription>
            Features included in your current plan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'grid', gap: 1 }}>
            {aiFeatures.map((feature) => (
              <Box
                key={feature.feature_id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, borderRadius: '8px', border: 1, borderColor: 'divider' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{feature.label}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {feature.description}
                  </Box>
                  {feature.processing && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                      Processing: {feature.processing === "local" ? "On-device" : "Secure Edge"}
                    </Box>
                  )}
                </div>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
    </>
  );
}
