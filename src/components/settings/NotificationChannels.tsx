import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

export function NotificationChannels() {
  const { toast } = useToast();
  const [channels, setChannels] = useState({
    email: {
      enabled: true,
      verified: true,
      address: "school@example.com",
    },
    sms: {
      enabled: false,
      verified: false,
      provider: "",
      apiKey: "",
    },
    whatsapp: {
      enabled: false,
      verified: false,
      phoneNumber: "",
    },
    push: {
      enabled: true,
      verified: true,
    },
  });

  const handleSave = () => {
    toast({
      title: "Settings saved",
      description: "Notification channel settings have been updated",
    });
  };

  return (
    <div className="space-y-6">
      {/* Email */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MailIcon className="h-5 w-5" />
              <CardTitle>Email Notifications</CardTitle>
            </div>
            <Badge variant={channels.email.verified ? "default" : "secondary"}>
              {channels.email.verified ? "Verified" : "Not Verified"}
            </Badge>
          </div>
          <CardDescription>
            Send notifications via email to students and parents
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="email-enabled">Enable Email Notifications</Label>
            <Switch
              id="email-enabled"
              checked={channels.email.enabled}
              onCheckedChange={(checked) =>
                setChannels({ ...channels, email: { ...channels.email, enabled: checked } })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email-address">From Email Address</Label>
            <Input
              id="email-address"
              type="email"
              value={channels.email.address}
              onChange={(e) =>
                setChannels({ ...channels, email: { ...channels.email, address: e.target.value } })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* SMS */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChatIcon className="h-5 w-5" />
              <CardTitle>SMS Notifications</CardTitle>
            </div>
            <Badge variant={channels.sms.verified ? "default" : "secondary"}>
              {channels.sms.verified ? "Verified" : "Not Configured"}
            </Badge>
          </div>
          <CardDescription>
            Send SMS notifications using Africa's Talking or Twilio
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="sms-enabled">Enable SMS Notifications</Label>
            <Switch
              id="sms-enabled"
              checked={channels.sms.enabled}
              onCheckedChange={(checked) =>
                setChannels({ ...channels, sms: { ...channels.sms, enabled: checked } })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sms-provider">SMS Provider</Label>
            <Input
              id="sms-provider"
              placeholder="e.g., Africa's Talking, Twilio"
              value={channels.sms.provider}
              onChange={(e) =>
                setChannels({ ...channels, sms: { ...channels.sms, provider: e.target.value } })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sms-api-key">API Key</Label>
            <Input
              id="sms-api-key"
              type="password"
              placeholder="Enter your SMS provider API key"
              value={channels.sms.apiKey}
              onChange={(e) =>
                setChannels({ ...channels, sms: { ...channels.sms, apiKey: e.target.value } })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* WhatsApp */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PhoneIcon className="h-5 w-5" />
              <CardTitle>WhatsApp Notifications</CardTitle>
            </div>
            <Badge variant={channels.whatsapp.verified ? "default" : "secondary"}>
              {channels.whatsapp.verified ? "Verified" : "Not Configured"}
            </Badge>
          </div>
          <CardDescription>
            Send WhatsApp messages via WhatsApp Business API
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="whatsapp-enabled">Enable WhatsApp Notifications</Label>
            <Switch
              id="whatsapp-enabled"
              checked={channels.whatsapp.enabled}
              onCheckedChange={(checked) =>
                setChannels({ ...channels, whatsapp: { ...channels.whatsapp, enabled: checked } })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="whatsapp-phone">Business Phone Number</Label>
            <Input
              id="whatsapp-phone"
              placeholder="+254 700 000 000"
              value={channels.whatsapp.phoneNumber}
              onChange={(e) =>
                setChannels({
                  ...channels,
                  whatsapp: { ...channels.whatsapp, phoneNumber: e.target.value },
                })
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Push Notifications */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <NotificationsIcon className="h-5 w-5" />
              <CardTitle>Push Notifications</CardTitle>
            </div>
            <Badge variant={channels.push.verified ? "default" : "secondary"}>
              {channels.push.verified ? "Active" : "Inactive"}
            </Badge>
          </div>
          <CardDescription>
            Send in-app push notifications to users
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="push-enabled">Enable Push Notifications</Label>
            <Switch
              id="push-enabled"
              checked={channels.push.enabled}
              onCheckedChange={(checked) =>
                setChannels({ ...channels, push: { ...channels.push, enabled: checked } })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} className="w-full" size="lg">
        <SaveIcon className="mr-2 h-4 w-4" />
        Save All Channel Settings
      </Button>
    </div>
  );
}