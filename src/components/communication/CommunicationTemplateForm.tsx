/**
 * Communication Template Form Component
 * Create and edit communication templates
 */

import React, { useState } from "react";
import ArticleIcon from "@mui/icons-material/Article";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import NotificationsIcon from "@mui/icons-material/Notifications";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";

export function CommunicationTemplateForm() {
  const { createTemplate, isCreating } = useCommunicationTemplates();
  const [formData, setFormData] = useState({
    template_name: "",
    template_type: "announcement" as const,
    subject_template: "",
    body_template: "",
    requires_approval: false,
    default_channels: [] as string[],
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTemplate({
      ...formData,
      variables: {},
      is_active: true,
    });
  };

  const toggleChannel = (channel: string) => {
    setFormData({
      ...formData,
      default_channels: formData.default_channels.includes(channel)
        ? formData.default_channels.filter((c) => c !== channel)
        : [...formData.default_channels, channel],
    });
  };

  const getTypeIcon = (type: string) => {
    const icons: Record<string, React.ComponentType<{ className?: string }>> = {
      announcement: Mail,
      alert: AlertTriangle,
      reminder: Bell,
      newsletter: Newspaper,
      emergency: AlertCircle,
    };
    const Icon = icons[type] || Mail;
    return <Icon className="h-4 w-4" />;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create Communication Template</CardTitle>
        <CardDescription>
          Design a reusable template for consistent messaging
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="template_name">Template Name</Label>
            <Input
              id="template_name"
              value={formData.template_name}
              onChange={(e) =>
                setFormData({ ...formData, template_name: e.target.value })
              }
              placeholder="End of Term Announcement"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="template_type">Template Type</Label>
            <Select
              value={formData.template_type}
              onValueChange={(value) =>
                setFormData({
                  ...formData,
                  template_type: value as "announcement",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="announcement">
                  <div className="flex items-center gap-2">
                    {getTypeIcon("announcement")}
                    <span>Announcement</span>
                  </div>
                </SelectItem>
                <SelectItem value="alert">
                  <div className="flex items-center gap-2">
                    {getTypeIcon("alert")}
                    <span>Alert</span>
                  </div>
                </SelectItem>
                <SelectItem value="reminder">
                  <div className="flex items-center gap-2">
                    {getTypeIcon("reminder")}
                    <span>Reminder</span>
                  </div>
                </SelectItem>
                <SelectItem value="newsletter">
                  <div className="flex items-center gap-2">
                    {getTypeIcon("newsletter")}
                    <span>Newsletter</span>
                  </div>
                </SelectItem>
                <SelectItem value="emergency">
                  <div className="flex items-center gap-2">
                    {getTypeIcon("emergency")}
                    <span>Emergency</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="subject_template">Subject Template</Label>
            <Input
              id="subject_template"
              value={formData.subject_template}
              onChange={(e) =>
                setFormData({ ...formData, subject_template: e.target.value })
              }
              placeholder="Important: {{topic}}"
              required
            />
            <p className="text-xs text-muted-foreground">
              Use {`{{variable}}`} for dynamic content
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="body_template">Message Body Template</Label>
            <Textarea
              id="body_template"
              value={formData.body_template}
              onChange={(e) =>
                setFormData({ ...formData, body_template: e.target.value })
              }
              placeholder="Dear {{recipient}},&#10;&#10;{{message_content}}&#10;&#10;Best regards,&#10;{{sender_name}}"
              rows={6}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Default Channels</Label>
            <div className="flex flex-wrap gap-2">
              {["email", "sms", "in_app", "push"].map((channel) => (
                <Badge
                  key={channel}
                  variant={
                    formData.default_channels.includes(channel)
                      ? "default"
                      : "outline"
                  }
                  className="cursor-pointer"
                  onClick={() => toggleChannel(channel)}
                >
                  {channel.toUpperCase().replace("_", " ")}
                </Badge>
              ))}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch
              id="requires_approval"
              checked={formData.requires_approval}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, requires_approval: checked })
              }
            />
            <Label htmlFor="requires_approval">
              Require approval before sending
            </Label>
          </div>

          <Button type="submit" disabled={isCreating} className="w-full">
            {isCreating ? "Creating..." : "Create Template"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
