import { useState } from "react";
import Box from "@mui/material/Box";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PhoneIcon from "@mui/icons-material/Phone";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/useToast";
import { Badge } from "@/components/ui/badge";

export function NotificationChannels() {
  const { toast } = useToast();
  const [channels, setChannels] = useState({
    email: { enabled: true, verified: true, address: "school@example.com" },
    sms: { enabled: false, verified: false, provider: "", apiKey: "" },
    whatsapp: { enabled: false, verified: false, phoneNumber: "" },
    push: { enabled: true, verified: true },
  });

  const handleSave = () => { toast({ title: "Settings saved", description: "Notification channel settings have been updated" }); };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MailIcon sx={{ height: 20, width: 20 }} /><CardTitle>Email Notifications</CardTitle>
            </Box>
            <Badge variant={channels.email.verified ? "default" : "secondary"}>{channels.email.verified ? "Verified" : "Not Verified"}</Badge>
          </Box>
          <CardDescription>Send notifications via email to students and parents</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="email-enabled">Enable Email Notifications</Label>
            <Switch id="email-enabled" checked={channels.email.enabled} onCheckedChange={(checked) => setChannels({ ...channels, email: { ...channels.email, enabled: checked } })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="email-address">From Email Address</Label>
            <Input id="email-address" type="email" value={channels.email.address} onChange={(e) => setChannels({ ...channels, email: { ...channels.email, address: e.target.value } })} />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ChatIcon sx={{ height: 20, width: 20 }} /><CardTitle>SMS Notifications</CardTitle></Box>
            <Badge variant={channels.sms.verified ? "default" : "secondary"}>{channels.sms.verified ? "Verified" : "Not Configured"}</Badge>
          </Box>
          <CardDescription>Send SMS notifications using Africa's Talking or Twilio</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="sms-enabled">Enable SMS Notifications</Label>
            <Switch id="sms-enabled" checked={channels.sms.enabled} onCheckedChange={(checked) => setChannels({ ...channels, sms: { ...channels.sms, enabled: checked } })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="sms-provider">SMS Provider</Label>
            <Input id="sms-provider" placeholder="e.g., Africa's Talking, Twilio" value={channels.sms.provider} onChange={(e) => setChannels({ ...channels, sms: { ...channels.sms, provider: e.target.value } })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="sms-api-key">API Key</Label>
            <Input id="sms-api-key" type="password" placeholder="Enter your SMS provider API key" value={channels.sms.apiKey} onChange={(e) => setChannels({ ...channels, sms: { ...channels.sms, apiKey: e.target.value } })} />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PhoneIcon sx={{ height: 20, width: 20 }} /><CardTitle>WhatsApp Notifications</CardTitle></Box>
            <Badge variant={channels.whatsapp.verified ? "default" : "secondary"}>{channels.whatsapp.verified ? "Verified" : "Not Configured"}</Badge>
          </Box>
          <CardDescription>Send WhatsApp messages via WhatsApp Business API</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="whatsapp-enabled">Enable WhatsApp Notifications</Label>
            <Switch id="whatsapp-enabled" checked={channels.whatsapp.enabled} onCheckedChange={(checked) => setChannels({ ...channels, whatsapp: { ...channels.whatsapp, enabled: checked } })} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="whatsapp-phone">Business Phone Number</Label>
            <Input id="whatsapp-phone" placeholder="+254 700 000 000" value={channels.whatsapp.phoneNumber} onChange={(e) => setChannels({ ...channels, whatsapp: { ...channels.whatsapp, phoneNumber: e.target.value } })} />
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><NotificationsIcon sx={{ height: 20, width: 20 }} /><CardTitle>Push Notifications</CardTitle></Box>
            <Badge variant={channels.push.verified ? "default" : "secondary"}>{channels.push.verified ? "Active" : "Inactive"}</Badge>
          </Box>
          <CardDescription>Send in-app push notifications to users</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="push-enabled">Enable Push Notifications</Label>
            <Switch id="push-enabled" checked={channels.push.enabled} onCheckedChange={(checked) => setChannels({ ...channels, push: { ...channels.push, enabled: checked } })} />
          </Box>
        </CardContent>
      </Card>

      <Button onClick={handleSave} sx={{ width: '100%' }} size="lg">
        <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />Save All Channel Settings
      </Button>
    </Box>
  );
}
