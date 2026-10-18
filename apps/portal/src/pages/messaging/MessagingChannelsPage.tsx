/**
 * Messaging Channels Page
 * Manage messaging channels and opt-ins
 */

import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import NotificationsIcon from "@mui/icons-material/Notifications";

import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useMessaging } from "@/hooks/useMessaging";
import { ErrorState } from "@/components/shared/ErrorState";

import Box from "@mui/material/Box";
interface MessageChannel { id: string; channel_type: string; provider?: string; is_active?: boolean }
interface MessageOptIn { id: string; channel_type: string; opted_in?: boolean }

export default function MessagingChannelsPage() {

  const { channels, optIns, channelsError, optInsError, refetchChannels, refetchOptIns, updateOptIn, isUpdating } = useMessaging();

  // INV-TRUTH-001: rejected channel/preference reads must not become zero cards
  // or unchecked consent switches.
  const readError = channelsError || optInsError;
  if (readError) return <ErrorState error={readError} title="Failed to load messaging settings"
    retry={() => void Promise.all([refetchChannels(), refetchOptIns()])} />;

  const typedChannels = (channels || []) as MessageChannel[];
  const typedOptIns = (optIns || []) as MessageOptIn[];
  const activeChannels = typedChannels.filter(c => c.is_active);
  const optedIn = typedOptIns.filter(o => o.opted_in);

  const channelIcons: Record<string, React.ReactNode> = { email: <EmailIcon sx={{ height: 16, width: 16 }} />, sms: <SmsIcon sx={{ height: 16, width: 16 }} />, whatsapp: <WhatsAppIcon sx={{ height: 16, width: 16 }} />, push: <NotificationsIcon sx={{ height: 16, width: 16 }} /> };
  const _channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-green-100 text-green-800", whatsapp: "bg-green-200 text-green-900", push: "bg-purple-100 text-purple-800", in_app: "bg-gray-100 text-gray-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Messaging Channels" description="Manage communication channels" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Channels</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedChannels.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <NotificationsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeChannels.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Opt-Ins</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{optedIn.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Coverage</CardTitle>
            <EmailIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedOptIns.length > 0 ? Math.round((optedIn.length / typedOptIns.length) * 100) : 0}%</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Available Channels</CardTitle><CardDescription>Configured channels</CardDescription></CardHeader>
        <CardContent>
          {typedChannels.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Channel</TableHead><TableHead>Provider</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedChannels.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell sx={{ fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>{channelIcons[c.channel_type] || <NotificationsIcon sx={{ height: 16, width: 16 }} />} <Box component="span" sx={{ textTransform: 'capitalize' }}>{c.channel_type}</Box></TableCell>
                    <TableCell>{c.provider || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge sx={c.is_active ? { bgcolor: 'success.light', color: 'success.dark' } : { bgcolor: 'grey.100', color: 'text.secondary' }}>{c.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No channels</p></Box>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your Preferences</CardTitle><CardDescription>Manage notification preferences</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {["sms", "whatsapp", "push"].map((channel) => {
            const optIn = typedOptIns.find(o => o.channel_type === channel);
            return (
              <Box key={channel} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{channelIcons[channel]} <Box component="span" sx={{ textTransform: 'capitalize' }}>{channel}</Box></Box>
                <Switch checked={optIn?.opted_in || false} onCheckedChange={(v) => updateOptIn({ channelType: channel as 'sms' | 'whatsapp' | 'push', optedIn: v })} disabled={isUpdating} />
              </Box>
            );
          })}
        </CardContent>
      </Card>
    </Box>
  );
}
