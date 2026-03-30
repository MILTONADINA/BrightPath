import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { LocalizationSettingsForm } from "./hooks/useSchoolSettingsConfig";

interface Props {
  localizationSettings: LocalizationSettingsForm;
  setLocalizationSettings: (s: LocalizationSettingsForm) => void;
  handleSaveLocalization: () => void;
}

export function SchoolSettingsLocalizationTab({ localizationSettings, setLocalizationSettings, handleSaveLocalization }: Props) {
  const update = (key: keyof LocalizationSettingsForm, value: string) => setLocalizationSettings({ ...localizationSettings, [key]: value });
  return (
    <Card>
      <CardHeader><CardTitle>Localization</CardTitle><CardDescription>Language, currency, and regional settings</CardDescription></CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Language</Label>
            <Select value={localizationSettings.language} onValueChange={(v) => update('language', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en">English</SelectItem><SelectItem value="sw">Kiswahili</SelectItem><SelectItem value="fr">French</SelectItem><SelectItem value="ar">Arabic</SelectItem></SelectContent></Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Currency</Label><Input value={localizationSettings.currency} onChange={(e) => update('currency', e.target.value)} placeholder="KES" /></Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Timezone</Label>
            <Select value={localizationSettings.timezone} onValueChange={(v) => update('timezone', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Africa/Nairobi">Africa/Nairobi (EAT)</SelectItem><SelectItem value="Africa/Lagos">Africa/Lagos (WAT)</SelectItem><SelectItem value="Africa/Johannesburg">Africa/Johannesburg (SAST)</SelectItem><SelectItem value="Africa/Cairo">Africa/Cairo (EET)</SelectItem></SelectContent></Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Date Format</Label>
            <Select value={localizationSettings.dateFormat} onValueChange={(v) => update('dateFormat', v)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem><SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem><SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem></SelectContent></Select>
          </Box>
        </Box>
        <Button onClick={handleSaveLocalization}>Save Localization Settings</Button>
      </CardContent>
    </Card>
  );
}
