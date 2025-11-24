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
  const [formData, setFormData] = useState<{
    broadcast_type: "single_tenant" | "multi_tenant" | "organization_wide";
    template_id: string;
    subject: string;
    content: string;
    channels: string[];
    recipient_count: number;
  }>({
    broadcast_type: "single_tenant",
    template_id: "",
    subject: "",
    content: "",
    channels: [],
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
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Broadcast Center</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Send messages to multiple schools and track delivery
        </p>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="compose" className="touch-manipulation">
            <Send className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            Compose
          </TabsTrigger>
          <TabsTrigger value="history" className="touch-manipulation">
            <History className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="compose" className="space-y-8 sm:space-y-6 mt-8 sm:mt-6">
          <Card>
            <CardHeader>
              <CardTitle>New Broadcast</CardTitle>
              <CardDescription>
                Send a message across your organization
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-4">
                <div className="space-y-3 sm:space-y-2">
                  <Label htmlFor="broadcast_type">Broadcast Scope</Label>
                  <Select
                    value={formData.broadcast_type}
                    onValueChange={(value) =>
                      setFormData({
                        ...formData,
                        broadcast_type: value as "single_tenant" | "multi_tenant" | "organization_wide",
                      })
                    }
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
                  <div className="space-y-3 sm:space-y-2">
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

                <div className="space-y-3 sm:space-y-2">
                  <Label htmlFor="subject">Subject</Label>
                  <Input
                    id="subject"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    placeholder="Important Announcement"
                    required
                  />
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <Label htmlFor="content">Message Content</Label>
                  <Textarea
                    id="content"
                    value={formData.content}
                    onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                    placeholder="Your message here..."
                    rows={8}
                    required
                    className="text-lg sm:text-base"
                  />
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <Label>Channels</Label>
                  <div className="flex flex-wrap gap-3 sm:gap-2">
                    {["email", "sms", "in_app", "push"].map((channel: string) => (
                      <Badge
                        key={channel}
                        variant={formData.channels.includes(channel) ? "default" : "outline"}
                        className="cursor-pointer touch-manipulation min-h-[48px] sm:min-h-[36px] px-5 sm:px-3 text-base sm:text-sm"
                        onClick={() => toggleChannel(channel)}
                      >
                        {channel.toUpperCase().replace("_", " ")}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 sm:space-y-2">
                  <Label htmlFor="recipient_count">Estimated Recipients</Label>
                  <Input
                    id="recipient_count"
                    type="number"
                    value={formData.recipient_count}
                    onChange={(e) =>
                      setFormData({ ...formData, recipient_count: parseInt(e.target.value, 10) || 0 })
                    }
                    min="1"
                    required
                  />
                </div>

                <Button type="submit" className="w-full touch-manipulation min-h-[56px] sm:min-h-[44px]">
                  <Radio className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
                  Send Broadcast
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-6 sm:space-y-4 mt-8 sm:mt-6">
          {isLoading ? (
            <div className="text-center py-16 sm:py-12 text-xl sm:text-base text-muted-foreground">Loading history...</div>
          ) : logs.length === 0 ? (
            <Card>
              <CardContent className="text-center py-16 sm:py-12">
                <History className="h-16 w-16 sm:h-12 sm:w-12 text-muted-foreground mx-auto mb-6 sm:mb-4" />
                <h3 className="text-2xl sm:text-lg font-semibold mb-3 sm:mb-2">No broadcast history</h3>
                <p className="text-lg sm:text-base text-muted-foreground">
                  Your broadcast messages will appear here
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6 sm:space-y-4">
              {logs.map((log) => (
                <Card key={log.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4 sm:gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 sm:gap-2">
                          {getStatusIcon(log)}
                          <CardTitle className="text-xl sm:text-lg truncate">{log.subject}</CardTitle>
                        </div>
                        <CardDescription className="mt-2 sm:mt-1 text-base sm:text-sm">
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </CardDescription>
                      </div>
                      <Badge variant="outline" className="text-base sm:text-sm shrink-0">
                        {log.broadcast_type.replace('_', ' ')}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-4 mb-6 sm:mb-4">
                      <div>
                        <p className="text-base sm:text-sm text-muted-foreground">Recipients</p>
                        <p className="text-2xl sm:text-lg font-semibold">{log.recipient_count}</p>
                      </div>
                      <div>
                        <p className="text-base sm:text-sm text-muted-foreground">Sent</p>
                        <p className="text-2xl sm:text-lg font-semibold">{log.sent_count}</p>
                      </div>
                      <div>
                        <p className="text-base sm:text-sm text-muted-foreground">Delivered</p>
                        <p className="text-2xl sm:text-lg font-semibold text-green-600">{log.delivered_count}</p>
                      </div>
                      <div>
                        <p className="text-base sm:text-sm text-muted-foreground">Failed</p>
                        <p className="text-2xl sm:text-lg font-semibold text-red-600">{log.failed_count}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 sm:gap-1">
                      {log.channels.map((channel: string) => (
                        <Badge key={channel} variant="secondary" className="text-sm sm:text-xs">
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
