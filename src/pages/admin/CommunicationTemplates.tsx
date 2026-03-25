/**
 * Communication Templates
 * Manage standardized messaging templates
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import SmsIcon from "@mui/icons-material/Sms";
import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import NotificationsIcon from "@mui/icons-material/Notifications";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const channelIcons: Record<string, React.ElementType> = {
  email: MailOutlineIcon,
  sms: SmsIcon,
  whatsapp: WhatsAppIcon,
  push: NotificationsIcon,
};

const templateTypes = [
  { id: "fee_reminder", label: "Fee Reminder" },
  { id: "attendance_alert", label: "Attendance Alert" },
  { id: "grade_notification", label: "Grade Notification" },
  { id: "event_announcement", label: "Event Announcement" },
  { id: "general", label: "General Message" },
];

const channels = ["email", "sms", "whatsapp", "push"];

export default function CommunicationTemplates() {
  const { t } = useTranslation('pages');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    template_name: "",
    template_type: "general",
    subject_template: "",
    body_template: "",
    default_channels: [] as string[],
    requires_approval: false,
    is_active: true,
  });

  const { templates, pendingApprovals, isLoading, createTemplate, isCreating, error } =
    useCommunicationTemplates();

  const handleCreate = () => {
    if (!formData.template_name || !formData.body_template) {
      return;
    }

    createTemplate({
      template_name: formData.template_name,
      template_type: formData.template_type,
      subject_template: formData.subject_template || null,
      body_template: formData.body_template,
      variables: [],
      default_channels: formData.default_channels,
      requires_approval: formData.requires_approval,
      is_active: formData.is_active,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const toggleChannel = (channel: string) => {
    setFormData((prev) => ({
      ...prev,
      default_channels: prev.default_channels.includes(channel)
        ? prev.default_channels.filter((c) => c !== channel)
        : [...prev.default_channels, channel],
    }));
  };

  const resetForm = () => {
    setFormData({
      template_name: "",
      template_type: "general",
      subject_template: "",
      body_template: "",
      default_channels: [],
      requires_approval: false,
      is_active: true,
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Communication Templates"
        description="Manage standardized message templates"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{templates?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Active</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {templates?.filter((t) => t.is_active).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Require Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {templates?.filter((t) => t.requires_approval).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Pending Approvals</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {pendingApprovals?.length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={() => setIsCreateDialogOpen(true)} aria-label="Create new template">
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Template
        </Button>
      </Box>

      {/* Templates Table */}
      <Card>
        <CardHeader>
          <CardTitle>Message Templates</CardTitle>
          <CardDescription>Create and manage communication templates</CardDescription>
        </CardHeader>
        <CardContent>
          {templates && templates.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Channels</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Approval</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{template.template_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ textTransform: 'capitalize' }}>
                        {template.template_type.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {template.default_channels?.map((channel) => {
                          const Icon = channelIcons[channel] || MailOutlineIcon;
                          return (
                            <Icon
                              key={channel}
                              sx={{ height: 16, width: 16, color: 'text.secondary' }}
                              title={channel}
                            />
                          );
                        })}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {template.requires_approval ? (
                        <Badge variant="secondary">Required</Badge>
                      ) : (
                        <Box component="span" sx={{ color: 'text.secondary' }}>-</Box>
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={template.is_active ? "default" : "secondary"}>
                        {template.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {format(new Date(template.created_at), "MMM d, yyyy")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <MailOutlineIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No templates yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsCreateDialogOpen(true)}
                aria-label="Create your first template"
              >
                Create your first template
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
          <DialogHeader>
            <DialogTitle>Create Template</DialogTitle>
            <DialogDescription>
              Create a new standardized message template
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2, maxHeight: '60vh', overflowY: 'auto' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Template Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Monthly Fee Reminder"
                value={formData.template_name}
                onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="type">Template Type</Label>
              <Select
                value={formData.template_type}
                onValueChange={(value) => setFormData({ ...formData, template_type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {templateTypes.map((type) => (
                    <SelectItem key={type.id} value={type.id}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="subject">Subject (for email)</Label>
              <Input
                id="subject"
                placeholder="e.g., Fee Payment Reminder for {{student_name}}"
                value={formData.subject_template}
                onChange={(e) => setFormData({ ...formData, subject_template: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="body">Message Body *</Label>
              <Textarea
                id="body"
                placeholder="Use {{variables}} for dynamic content"
                rows={4}
                value={formData.body_template}
                onChange={(e) => setFormData({ ...formData, body_template: e.target.value })}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Available variables: {"{{student_name}}"}, {"{{parent_name}}"}, {"{{amount}}"}, {"{{due_date}}"}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Default Channels</Label>
              <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                {channels.map((channel) => {
                  const Icon = channelIcons[channel];
                  return (
                    <Box key={channel} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Checkbox
                        id={channel}
                        checked={formData.default_channels.includes(channel)}
                        onCheckedChange={() => toggleChannel(channel)}
                      />
                      <label htmlFor={channel} sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.875rem' }}>
                        <Icon sx={{ height: 16, width: 16 }} />
                        <Box component="span" sx={{ textTransform: 'capitalize' }}>{channel}</Box>
                      </label>
                    </Box>
                  );
                })}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Checkbox
                id="approval"
                checked={formData.requires_approval}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, requires_approval: !!checked })
                }
              />
              <label htmlFor="approval" sx={{ fontSize: '0.875rem' }}>
                Require approval before sending
              </label>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)} aria-label="Cancel creation">
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isCreating} aria-label="Confirm create template">
              {isCreating ? "Creating..." : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
