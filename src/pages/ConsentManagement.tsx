/**
 * Consent Management Page
 * Allows users to manage their communication preferences
 */

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { consentService, MessageChannel } from "@/lib/consents/consentService";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, Mail, Phone, MessageCircle } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";

const channelConfig: Record<
  MessageChannel,
  { label: string; description: string; icon: any }
> = {
  in_app: {
    label: "In-App Notifications",
    description: "Receive notifications within the application",
    icon: MessageSquare,
  },
  email: {
    label: "Email",
    description: "Receive messages via email",
    icon: Mail,
  },
  sms: {
    label: "SMS",
    description: "Receive text messages on your phone",
    icon: Phone,
  },
  whatsapp: {
    label: "WhatsApp",
    description: "Receive messages on WhatsApp",
    icon: MessageCircle,
  },
};

export default function ConsentManagement() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: consents, isLoading } = useQuery({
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
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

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
      queryClient.invalidateQueries({ queryKey: ["consents"] });
      toast({
        title: "Preferences updated",
        description: "Your communication preferences have been saved",
      });
    },
    onError: (error) => {
      console.error("Error updating consent:", error);
      toast({
        title: "Error",
        description: "Failed to update preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Communication Preferences</h1>
          <p className="text-muted-foreground">
            Control how you receive messages and notifications
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Channel Preferences</CardTitle>
            <CardDescription>
              Choose which channels you'd like to receive messages on
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading preferences...</p>
            ) : (
              Object.entries(channelConfig).map(([channel, config]) => {
                const consent = consents?.find((c) => c.channel === channel);
                const Icon = config.icon;

                return (
                  <div
                    key={channel}
                    className="flex items-center justify-between space-x-4 p-4 rounded-lg border"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <Label htmlFor={channel} className="font-medium">
                          {config.label}
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          {config.description}
                        </p>
                      </div>
                    </div>
                    <Switch
                      id={channel}
                      checked={consent?.consented ?? false}
                      onCheckedChange={(checked) =>
                        toggleMutation.mutate({
                          channel: channel as MessageChannel,
                          enabled: checked,
                        })
                      }
                      disabled={toggleMutation.isPending}
                    />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>About Communication Consent</CardTitle>
            <CardDescription>
              Your privacy and preferences matter to us
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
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
      </div>
    </DashboardLayout>
  );
}
