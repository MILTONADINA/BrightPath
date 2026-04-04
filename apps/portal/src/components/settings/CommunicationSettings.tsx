import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Box } from "@mui/material";

interface CommunicationSettingsProps {
  enableSMS: boolean;
  enableEmail: boolean;
  enableWhatsApp: boolean;
  onToggle: (field: string, value: boolean) => void;
}

export function CommunicationSettings({ enableSMS, enableEmail, enableWhatsApp, onToggle }: CommunicationSettingsProps) {
  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle sx={{ fontSize: { md: '1.25rem' } }}>Communication Settings</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 }, p: { md: 3 } }}>
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.5 } }}>
          <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
              <Label sx={{ fontSize: { md: '1rem' } }}>Enable SMS Notifications</Label>
              <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                Send SMS messages to parents and students
              </Box>
            </Box>
            <Switch
              checked={enableSMS}
              onCheckedChange={(checked) => onToggle('enableSMS', checked)}
              sx={{ touchAction: 'manipulation' }}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
              <Label sx={{ fontSize: { md: '1rem' } }}>Enable Email Notifications</Label>
              <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                Send email notifications
              </Box>
            </Box>
            <Switch
              checked={enableEmail}
              onCheckedChange={(checked) => onToggle('enableEmail', checked)}
              sx={{ touchAction: 'manipulation' }}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: { md: 'center' }, justifyContent: 'space-between', gap: { sm: 1.5 } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25, flex: 1 }}>
              <Label sx={{ fontSize: { md: '1rem' } }}>Enable WhatsApp Notifications</Label>
              <Box component="p" sx={{ fontSize: { xs: '0.625rem', md: '0.875rem' }, color: 'text.secondary' }}>
                Send WhatsApp messages
              </Box>
            </Box>
            <Switch
              checked={enableWhatsApp}
              onCheckedChange={(checked) => onToggle('enableWhatsApp', checked)}
              sx={{ touchAction: 'manipulation' }}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
