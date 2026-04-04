import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";

interface UserNotificationPrefsProps {
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  marketingEmails: boolean;
  onChange: (field: string, value: boolean) => void;
}

export function UserNotificationPrefs({
  emailNotifications,
  smsNotifications,
  pushNotifications,
  marketingEmails,
  onChange,
}: UserNotificationPrefsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification Preferences</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="emailNotifications">Email Notifications</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Receive notifications via email
              </Box>
            </Box>
            <Switch
              id="emailNotifications"
              checked={emailNotifications}
              onCheckedChange={(checked) => onChange("emailNotifications", checked)}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="smsNotifications">SMS Notifications</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Receive notifications via SMS
              </Box>
            </Box>
            <Switch
              id="smsNotifications"
              checked={smsNotifications}
              onCheckedChange={(checked) => onChange("smsNotifications", checked)}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="pushNotifications">Push Notifications</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Receive push notifications
              </Box>
            </Box>
            <Switch
              id="pushNotifications"
              checked={pushNotifications}
              onCheckedChange={(checked) => onChange("pushNotifications", checked)}
            />
          </Box>

          <Separator />

          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              <Label htmlFor="marketingEmails">Marketing Emails</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Receive marketing and promotional emails
              </Box>
            </Box>
            <Switch
              id="marketingEmails"
              checked={marketingEmails}
              onCheckedChange={(checked) => onChange("marketingEmails", checked)}
            />
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
