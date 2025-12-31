/**
 * Message Opt-In Settings Component
 * Allow users to manage messaging channel preferences
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useMessaging } from "@/hooks/useMessaging";

export function MessageOptInSettings() {
  const { optIns, updateOptIn, isUpdating } = useMessaging();

  const channelConfig = {
    sms: {
      icon: SmartphoneIcon,
      label: "SMS Messages",
      description: "Receive text messages for important updates",
    },
    whatsapp: {
      icon: ChatBubbleIcon,
      label: "WhatsApp",
      description: "Get notifications via WhatsApp",
    },
    push: {
      icon: NotificationsIcon,
      label: "Push Notifications",
      description: "Receive push notifications on your device",
    },
  };

  const getOptInStatus = (channelType: 'sms' | 'whatsapp' | 'push') => {
    const optIn = optIns.find(o => o.channel_type === channelType);
    return optIn?.opted_in ?? false;
  };

  const handleToggle = (channelType: 'sms' | 'whatsapp' | 'push', enabled: boolean) => {
    updateOptIn({ channelType, optedIn: enabled });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <ChatIcon className="h-6 w-6 text-primary" />
          <div>
            <CardTitle>Messaging Preferences</CardTitle>
            <CardDescription>
              Choose how you'd like to receive notifications
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {(Object.keys(channelConfig) as Array<keyof typeof channelConfig>).map((channel) => {
          const config = channelConfig[channel];
          const Icon = config.icon;
          const isOptedIn = getOptInStatus(channel);

          return (
            <div
              key={channel}
              className="flex items-center justify-between space-x-4"
            >
              <div className="flex items-start gap-3 flex-1">
                <Icon className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="space-y-0.5">
                  <Label htmlFor={channel} className="text-base cursor-pointer">
                    {config.label}
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    {config.description}
                  </p>
                </div>
              </div>
              <Switch
                id={channel}
                checked={isOptedIn}
                onCheckedChange={(checked) => handleToggle(channel, checked)}
                disabled={isUpdating}
              />
            </div>
          );
        })}

        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground">
            💡 Tip: We recommend keeping at least one notification method enabled to stay updated
            on important school information.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
