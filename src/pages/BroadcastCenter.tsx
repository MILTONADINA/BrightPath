/**
 * Broadcast Center Page
 * Send and track organization-wide communications
 */

import { useState } from "react";
import { useBroadcastLogs } from "@/hooks/useBroadcastLogs";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Radio, History, Send, CheckCircle2, XCircle, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function BroadcastCenter() {
  const { logs, isLoading, createBroadcast } = useBroadcastLogs();
  const { templates } = useCommunicationTemplates();
  const [selectedTab, setSelectedTab] = useState("compose");
  const [formData, setFormData] = useState({
    broadcast_type: "single_tenant" as const,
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

  const getStatusIcon = (log: any) => {
    if (log.sent_at) {
      const successRate = log.delivered_count / log.sent_count;
      if (successRate > 0.9) return <CheckCircle2 className="h-4 w-4 text-green-500" />;
      if (successRate > 0.7) return <Clock className="h-4 w-4 text-yellow-500" />;
      return <XCircle className="h-4 w-4 text-red-500" />;
    }
    return <Clock className="h-4 w-4 text-muted-foreground" />;
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Broadcast Center</h1>
        <p className="text-muted-foreground mt-2">
          Send messages to multiple schools and track delivery
        </p>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="compose">
            <Send className="h-4 w-4 mr-2" />
            Compose
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="h-4 w-4 mr-2" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle>New Broadcast</CardTitle>
              <CardDescription>
                Send a message across your organization
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="broadcast_type">Broadcast Scope</Label>
                  <Select
                    value={formData.broadcast_type}
                    onValueChange={(value: any) => setFormData({ ...formData, broadcast_type: value })}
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
                </div>

                {templates.length > 0 && (
                  <div className="space-y-2">
                    <Label htmlFor="template_id">Use Template (Optional)</Label>
                    <Select
                      value={formData.template_id}
                      onValueChange={(value) => {
                        const template = templates.find(t => t.id === value);
                        if (template) {
                          setFormData({
                            ...formData,
                            template_id: value,
                            subject: template.subject_template,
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
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Input
                    id="subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="Important Announcement"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content">Message Content</Label>
                  <Textarea
                    id="content"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="Your message here..."
                    rows={8}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label>Channels</Label>
                  <div className="flex flex-wrap gap-2">
                    {['email', 'sms', 'in_app', 'push'].map((channel) => (
                      <Badge
                        key={channel}
                        variant={formData.channels.includes(channel) ? "default" : "outline"}
                        className="cursor-pointer"
                        onClick={() => toggleChannel(channel)}
                      >
                        {channel.toUpperCase().replace('_', ' ')}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="recipient_count">Estimated Recipients</Label>
                  <Input
                    id="recipient_count"
                    type="number"
                    value={formData.recipient_count}
                    onChange={(e) => setFormData({ ...formData, recipient_count: parseInt(e.target.value) })}
                    min="1"
                    required
                  />
                </div>

                <Button type="submit" className="w-full">
                  <Radio className="h-4 w-4 mr-2" />
                  Send Broadcast
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4 mt-6">
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading history...</div>
          ) : logs.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <History className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No broadcast history</h3>
                <p className="text-muted-foreground">
                  Your broadcast messages will appear here
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {logs.map((log) => (
                <Card key={log.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(log)}
                          <CardTitle className="text-lg">{log.subject}</CardTitle>
                        </div>
                        <CardDescription className="mt-1">
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </CardDescription>
                      </div>
                      <Badge variant="outline">
                        {log.broadcast_type.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      <div>
                        <p className="text-sm text-muted-foreground">Recipients</p>
                        <p className="text-lg font-semibold">{log.recipient_count}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Sent</p>
                        <p className="text-lg font-semibold">{log.sent_count}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Delivered</p>
                        <p className="text-lg font-semibold text-green-600">{log.delivered_count}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Failed</p>
                        <p className="text-lg font-semibold text-red-600">{log.failed_count}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {log.channels.map((channel) => (
                        <Badge key={channel} variant="secondary" className="text-xs">
                          {channel}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
