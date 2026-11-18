/**
 * Communication Template Form Component
 * Create and edit communication templates
 */

import type { SvgIconProps } from "@mui/material/SvgIcon";
import React, { useState } from "react";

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
import { Box } from "@mui/material";
import MailIcon from "@mui/icons-material/Mail";
import WarningIcon from "@mui/icons-material/Warning";
import NotificationsIcon from "@mui/icons-material/Notifications";
import NewspaperIcon from "@mui/icons-material/Newspaper";
import ErrorIcon from "@mui/icons-material/Error";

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
      variables: [],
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
    const icons: Record<string, React.ComponentType<SvgIconProps>> = {
      announcement: MailIcon,
      alert: WarningIcon,
      reminder: NotificationsIcon,
      newsletter: NewspaperIcon,
      emergency: ErrorIcon,
    };
    const Icon = icons[type] || MailIcon;
    return <Icon sx={{ height: 16, width: 16 }} />;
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
        <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getTypeIcon("announcement")}
                    <span>Announcement</span>
                  </Box>
                </SelectItem>
                <SelectItem value="alert">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getTypeIcon("alert")}
                    <span>Alert</span>
                  </Box>
                </SelectItem>
                <SelectItem value="reminder">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getTypeIcon("reminder")}
                    <span>Reminder</span>
                  </Box>
                </SelectItem>
                <SelectItem value="newsletter">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getTypeIcon("newsletter")}
                    <span>Newsletter</span>
                  </Box>
                </SelectItem>
                <SelectItem value="emergency">
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {getTypeIcon("emergency")}
                    <span>Emergency</span>
                  </Box>
                </SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Use {`{{variable}}`} for dynamic content
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Default Channels</Label>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {["email", "sms", "in_app", "push"].map((channel) => (
                <Badge
                  key={channel}
                  variant={
                    formData.default_channels.includes(channel)
                      ? "default"
                      : "outline"
                  }
                  sx={{ cursor: 'pointer' }}
                  onClick={() => toggleChannel(channel)}
                >
                  {channel.toUpperCase().replace("_", " ")}
                </Badge>
              ))}
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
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
          </Box>

          <Button type="submit" disabled={isCreating} sx={{ width: '100%' }}>
            {isCreating ? "Creating..." : "Create Template"}
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
