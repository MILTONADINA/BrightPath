import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { CommunicationSettingsForm } from "./hooks/useSchoolSettingsConfig";

interface Props {
  communicationSettings: CommunicationSettingsForm;
  setCommunicationSettings: (s: CommunicationSettingsForm) => void;
  handleSaveCommunication: () => void;
}

export function SchoolSettingsChannelsTab({ communicationSettings, setCommunicationSettings, handleSaveCommunication }: Props) {
  const toggle = (key: keyof CommunicationSettingsForm) => setCommunicationSettings({ ...communicationSettings, [key]: !communicationSettings[key] });
  return (
    <Card>
      <CardHeader><CardTitle>Communication Channels</CardTitle><CardDescription>Configure how you communicate with parents</CardDescription></CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {([['enableSMS', 'SMS Notifications', 'Send attendance and fee alerts via SMS'], ['enableWhatsApp', 'WhatsApp Messaging', 'Send messages via WhatsApp'], ['enableEmail', 'Email Communications', 'Send reports and notices via email']] as const).map(([key, label, desc]) => (
          <Box key={key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Box><Label>{label}</Label><Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{desc}</Box></Box>
            <Switch checked={communicationSettings[key]} onCheckedChange={() => toggle(key)} />
          </Box>
        ))}
        <Button onClick={handleSaveCommunication}>Save Communication Settings</Button>
      </CardContent>
    </Card>
  );
}
