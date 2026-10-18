import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { PrivacySettingsForm } from "./hooks/useSchoolSettingsConfig";

interface Props {
  privacySettings: PrivacySettingsForm;
  setPrivacySettings: (s: PrivacySettingsForm) => void;
  handleUpdatePrivacy: () => void;
  settingsLoaded: boolean;
}

export function SchoolSettingsPrivacyTab({ privacySettings, setPrivacySettings, handleUpdatePrivacy, settingsLoaded }: Props) {
  const toggle = (key: keyof PrivacySettingsForm) => setPrivacySettings({ ...privacySettings, [key]: !privacySettings[key] });
  return (
    <Card>
      <CardHeader><CardTitle>Privacy &amp; Consent</CardTitle><CardDescription>Data protection and consent management</CardDescription></CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {!settingsLoaded && (
          <Box sx={{ color: 'error.main', fontSize: '0.875rem' }}>
            Stored privacy settings could not be loaded. Editing and saving are disabled.
          </Box>
        )}
        {([['requireConsentForCommunications', 'Require Consent', 'Parents must opt-in before receiving messages'], ['allowDataExport', 'Allow Data Export', 'Enable parents to export their data (GDPR/DPA)'], ['auditLogging', 'Audit Logging', 'Track all administrative actions']] as const).map(([key, label, desc]) => (
          <Box key={key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box><Label>{label}</Label><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{desc}</Box></Box>
            <Switch disabled={!settingsLoaded} checked={privacySettings[key]} onCheckedChange={() => toggle(key)} />
          </Box>
        ))}
        <Button disabled={!settingsLoaded} onClick={handleUpdatePrivacy}>Save Privacy Settings</Button>
      </CardContent>
    </Card>
  );
}
