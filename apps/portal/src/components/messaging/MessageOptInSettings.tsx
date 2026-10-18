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
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function MessageOptInSettings() {
  const { optIns, optInsError, refetchOptIns, updateOptIn, isUpdating } = useMessaging();

  // INV-TRUTH-001: a consent-read outage must not render every persisted
  // preference as switched off.
  if (optInsError) return <ErrorState error={optInsError} title="Failed to load messaging preferences"
    retry={() => void refetchOptIns()} />;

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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <ChatIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          <div>
            <CardTitle>Messaging Preferences</CardTitle>
            <CardDescription>
              Choose how you'd like to receive notifications
            </CardDescription>
          </div>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {(Object.keys(channelConfig) as Array<keyof typeof channelConfig>).map((channel) => {
          const config = channelConfig[channel];
          const Icon = config.icon;
          const isOptedIn = getOptInStatus(channel);

          return (
            <Box
              key={channel}
              sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 2 }}
            >
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, flex: 1 }}>
                <Icon sx={{ height: 20, width: 20, color: 'text.secondary', mt: 0.25 }} />
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor={channel} sx={{ fontSize: '1rem', cursor: 'pointer' }}>
                    {config.label}
                  </Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {config.description}
                  </Box>
                </Box>
              </Box>
              <Switch
                id={channel}
                checked={isOptedIn}
                onCheckedChange={(checked) => handleToggle(channel, checked)}
                disabled={isUpdating}
              />
            </Box>
          );
        })}

        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            💡 Tip: We recommend keeping at least one notification method enabled to stay updated
            on important school information.
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
