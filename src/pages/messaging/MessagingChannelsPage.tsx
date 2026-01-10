/**
 * Messaging Channels Page
 * Manage messaging channels and opt-ins
 */

import EmailIcon from "@mui/icons-material/Email";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import NotificationsIcon from "@mui/icons-material/Notifications";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useMessaging } from "@/hooks/useMessaging";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
interface MessageChannel { id: string; channel_type: string; provider?: string; is_active?: boolean }
interface MessageOptIn { id: string; channel_type: string; opted_in?: boolean }

export default function MessagingChannelsPage() {
  const { t } = useTranslation('pages');
  const { channels, optIns, updateOptIn, isUpdating } = useMessaging();

  const typedChannels = (channels || []) as MessageChannel[];
  const typedOptIns = (optIns || []) as MessageOptIn[];
  const activeChannels = typedChannels.filter(c => c.is_active);
  const optedIn = typedOptIns.filter(o => o.opted_in);

  const channelIcons: Record<string, React.ReactNode> = { email: <EmailIcon className="h-4 w-4" />, sms: <SmsIcon className="h-4 w-4" />, whatsapp: <WhatsAppIcon className="h-4 w-4" />, push: <NotificationsIcon className="h-4 w-4" /> };
  const channelColors: Record<string, string> = { email: "bg-blue-100 text-blue-800", sms: "bg-green-100 text-green-800", whatsapp: "bg-green-200 text-green-900", push: "bg-purple-100 text-purple-800", in_app: "bg-gray-100 text-gray-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Messaging Channels" description="Manage communication channels" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Channels</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedChannels.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <NotificationsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeChannels.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Opt-Ins</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{optedIn.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Coverage</CardTitle>
            <EmailIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedOptIns.length > 0 ? Math.round((optedIn.length / typedOptIns.length) * 100) : 0}%</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Available Channels</CardTitle><CardDescription>Configured channels</CardDescription></CardHeader>
        <CardContent>
          {typedChannels.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Channel</TableHead><TableHead>Provider</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedChannels.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium flex items-center gap-2">{channelIcons[c.channel_type] || <NotificationsIcon className="h-4 w-4" />} <span className="capitalize">{c.channel_type}</span></TableCell>
                    <TableCell>{c.provider || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={c.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{c.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No channels</p></div>)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Your Preferences</CardTitle><CardDescription>Manage notification preferences</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {["sms", "whatsapp", "push"].map((channel) => {
            const optIn = typedOptIns.find(o => o.channel_type === channel);
            return (
              <div key={channel} className="flex items-center justify-between">
                <div className="flex items-center gap-2">{channelIcons[channel]} <span className="capitalize">{channel}</span></div>
                <Switch checked={optIn?.opted_in || false} onCheckedChange={(v) => updateOptIn({ channelType: channel as 'sms' | 'whatsapp' | 'push', optedIn: v })} disabled={isUpdating} />
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
