/**
 * Consent Management Page
 * Allows users to manage their communication preferences
 */

import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import ChatIcon from "@mui/icons-material/Chat";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { consentService, MessageChannel } from "@/lib/consents/consentService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { describeFormError } from "@/components/ux/ux-form-errors";

const channelConfig: Record<
  MessageChannel,
  { label: string; description: string; icon: React.ComponentType<{ className?: string }> }
> = {
  in_app: {
    label: "In-App Notifications",
    description: "Receive notifications within the application",
    icon: ChatIcon,
  },
  email: {
    label: "Email",
    description: "Receive messages via email",
    icon: MailIcon,
  },
  sms: {
    label: "SMS",
    description: "Receive text messages on your phone",
    icon: PhoneIcon,
  },
  whatsapp: {
    label: "WhatsApp",
    description: "Receive messages on WhatsApp",
    icon: ChatBubbleIcon,
  },
};

export default function ConsentManagement() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: consents, isLoading, error, refetch } = useQuery({
    queryKey: ["consents", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const channels: MessageChannel[] = ["in_app", "email", "sms", "whatsapp"];
      const results = await Promise.all(
        channels.map(async (channel) => ({
          channel,
          consented: await consentService.hasConsent(user.id, channel),
        }))
      );

      return results;
    },
    enabled: !!user?.id,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({
      channel,
      enabled,
    }: {
      channel: MessageChannel;
      enabled: boolean;
    }) => {
      if (!user?.id || !profile?.tenant_id) {
        toast({
          title: "Authentication Required",
          description: "Please log in to manage consent preferences.",
          variant: "destructive",
        });
        return;
      }

      if (enabled) {
        await consentService.grantConsent(
          user.id,
          profile.tenant_id,
          channel,
          "user_settings"
        );
      } else {
        await consentService.revokeConsent(user.id, channel);
      }
    },
    onSuccess: () => {
      toast({
        title: "Preferences updated",
        description: "Your communication preferences have been saved",
      });
      void queryClient.invalidateQueries({ queryKey: ["consents"] });
    },
    onError: async (error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error updating consent:", error);
      toast({
        // FR-016: plain, blame-free copy; the switch keeps its last saved state.
        title: "Not saved",
        description: describeFormError(error, []).summary,
        variant: "destructive",
      });
    },
  });

  // INV-TRUTH-001: an unreadable consent record must not become editable opt-out defaults.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Communication Preferences</Box>
          <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
            Control how you receive messages and notifications
          </Box>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Channel Preferences</CardTitle>
            <CardDescription>
              Choose which channels you'd like to receive messages on
            </CardDescription>
          </CardHeader>
          {/* FR-011: autofill must never set a consent switch. */}
          <CardContent>
          <Box component="form" autoComplete="off" onSubmit={(e: React.FormEvent) => e.preventDefault()} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {isLoading ? (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Loading preferences...</Box>
            ) : (
              Object.entries(channelConfig).map(([channel, config]) => {
                const consent = consents?.find((c) => c.channel === channel);
                const Icon = config.icon;

                return (
                  <Box
                    key={channel}
                    sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 3, p: 3, borderRadius: '8px', border: 1, borderColor: 'divider' }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1, minWidth: 0 }}>
                      <Box sx={{ p: 1.5, borderRadius: '8px', flexShrink: 0, bgcolor: 'primary.light' }}>
                        <Icon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Label htmlFor={channel} sx={{ fontWeight: 500, fontSize: '1rem' }}>
                          {config.label}
                        </Label>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {config.description}
                        </Box>
                      </Box>
                    </Box>
                    <Switch
                      id={channel}
                      name={`consent-${channel}`}
                      aria-describedby={`${channel}-state`}
                      checked={consent?.consented ?? false}
                      onCheckedChange={(checked) =>
                        toggleMutation.mutate({
                          channel: channel as MessageChannel,
                          enabled: checked,
                        })
                      }
                      disabled={toggleMutation.isPending}
                    />
                    <Box component="span" id={`${channel}-state`} sx={{ fontSize: '0.875rem', minWidth: '2.5rem' }}>
                      {consent?.consented ? "On" : "Off"}
                    </Box>
                  </Box>
                );
              })
            )}
          </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About Communication Consent</CardTitle>
            <CardDescription>
              Your privacy and preferences matter to us
            </CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <p>
              • You control which channels you receive messages on
            </p>
            <p>
              • You can change these preferences at any time
            </p>
            <p>
              • Critical system notifications may still be sent via in-app messages
            </p>
            <p>
              • Senders will automatically use your preferred channels when available
            </p>
          </CardContent>
        </Card>
    </Box>
  );
}
