/**
 * Broadcast Center Page
 * Send and track organization-wide communications
 */

import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HistoryIcon from "@mui/icons-material/History";
import SendIcon from "@mui/icons-material/Send";
import { useBroadcastLogs, type BroadcastLog } from "@/hooks/useBroadcastLogs";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDistanceToNow } from "date-fns";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export default function BroadcastCenter() {
  const { logs, isLoading: logsLoading, error: logsError, refetch: refetchLogs, createBroadcast } = useBroadcastLogs();
  const { templates, isLoading: templatesLoading, error: templatesError, refetch: refetchTemplates } = useCommunicationTemplates();
  const [selectedTab, setSelectedTab] = useState("compose");
  const [formData, setFormData] = useState({
    broadcast_type: "single_tenant" as BroadcastLog["broadcast_type"],
    template_id: "",
    subject: "",
    content: "",
    channels: [] as string[],
    recipient_count: 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createBroadcast({
      broadcastType: formData.broadcast_type,
      templateId: formData.template_id || undefined,
      subject: formData.subject,
      content: formData.content,
      channels: formData.channels,
      recipientCount: formData.recipient_count,
    });
  };

  const toggleChannel = (channel: string) => {
    setFormData({
      ...formData,
      channels: formData.channels.includes(channel)
        ? formData.channels.filter(c => c !== channel)
        : [...formData.channels, channel],
    });
  };

  const getStatusIcon = (log: BroadcastLog) => {
    if (log.sent_at) {
      const successRate = log.delivered_count / log.sent_count;
      if (successRate > 0.9) return <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />;
      if (successRate > 0.7) return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />;
      return <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />;
    }
    return <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />;
  };

  if (logsLoading || templatesLoading) return <Box sx={{ textAlign: "center", py: 8 }}>Loading broadcasts...</Box>;
  const error = logsError || templatesError;
  // INV-TRUTH-001: failed log/template reads must not become empty history or a template-less send form.
  if (error) return <ErrorState error={error} retry={() => { void Promise.all([refetchLogs(), refetchTemplates()]); }} />;

  return (
    <Box sx={{ maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: 4 }}>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Broadcast Center</Box>
        <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary', mt: 1 }}>
          Send messages to multiple schools and track delivery
        </Box>
      </Box>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="compose">
            <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Compose
          </TabsTrigger>
          <TabsTrigger value="history">
            <HistoryIcon sx={{ height: 16, width: 16, mr: 1 }} />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose" sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 3 }}>
          <Card>
            <CardHeader>
              <CardTitle>New Broadcast</CardTitle>
              <CardDescription>
                Send a message across your organization
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="broadcast_type">Broadcast Scope</Label>
                  <Select
                    value={formData.broadcast_type}
                    onValueChange={(value) => setFormData({ ...formData, broadcast_type: value as BroadcastLog["broadcast_type"] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single_tenant">Single School</SelectItem>
                      <SelectItem value="multi_tenant">Multiple Schools</SelectItem>
                      <SelectItem value="organization_wide">Organization-wide</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>

                {templates.length > 0 && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Label htmlFor="template_id">Use Template (Optional)</Label>
                    <Select
                      value={formData.template_id}
                      onValueChange={(value) => {
                        const template = templates.find(t => t.id === value);
                        if (template) {
                          setFormData({
                            ...formData,
                            template_id: value,
                            subject: template.subject_template ?? "",
                            content: template.body_template,
                            channels: template.default_channels,
                          });
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a template" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.map((template) => (
                          <SelectItem key={template.id} value={template.id}>
                            {template.template_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="subject">Subject</Label>
                  <Input
                    id="subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="Important Announcement"
                    required
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="content">Message Content</Label>
                  <Textarea
                    id="content"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="Your message here..."
                    rows={8}
                    required
                    sx={{ fontSize: '1rem' }}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label>Channels</Label>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                    {['email', 'sms', 'in_app', 'push'].map((channel) => (
                      <Badge
                        key={channel}
                        variant={formData.channels.includes(channel) ? "default" : "outline"}
                        sx={{ cursor: 'pointer', minHeight: '36px', px: 1.5, fontSize: '0.875rem' }}
                        onClick={() => toggleChannel(channel)}
                      >
                        {channel.toUpperCase().replace('_', ' ')}
                      </Badge>
                    ))}
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Label htmlFor="recipient_count">Estimated Recipients</Label>
                  <Input
                    id="recipient_count"
                    type="number"
                    value={formData.recipient_count}
                    onChange={(e) => setFormData({ ...formData, recipient_count: parseInt(e.target.value) })}
                    min="1"
                    required
                  />
                </Box>

                <Button type="submit" sx={{ width: '100%', minHeight: '44px' }}>
                  <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Send Broadcast
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 3 }}>
          {logs.length === 0 ? (
            <Card>
              <CardContent sx={{ textAlign: 'center', py: 6 }}>
                <HistoryIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No broadcast history</Box>
                <Box component="p" sx={{ fontSize: '1rem', color: 'text.secondary' }}>
                  Your broadcast messages will appear here
                </Box>
              </CardContent>
            </Card>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              {logs.map((log) => (
                <Card key={log.id}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          {getStatusIcon(log)}
                          <CardTitle sx={{ fontSize: '1.125rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.subject}</CardTitle>
                        </Box>
                        <CardDescription sx={{ mt: 0.5, fontSize: '0.875rem' }}>
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </CardDescription>
                      </Box>
                      <Badge variant="outline" sx={{ fontSize: '0.875rem', flexShrink: 0 }}>
                        {log.broadcast_type.replace('_', ' ')}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' }, gap: 3, mb: 3 }}>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Recipients</Box>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{log.recipient_count}</Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Sent</Box>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{log.sent_count}</Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Delivered</Box>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'success.main' }}>{log.delivered_count}</Box>
                      </div>
                      <div>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Failed</Box>
                        <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600, color: 'error.main' }}>{log.failed_count}</Box>
                      </div>
                    </Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {log.channels.map((channel) => (
                        <Badge key={channel} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                          {channel}
                        </Badge>
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </TabsContent>
      </Tabs>
    </Box>
  );
}
