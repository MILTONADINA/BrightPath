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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Communication Templates"
        description="Manage standardized message templates"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{templates?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {templates?.filter((t) => t.is_active).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Require Approval</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {templates?.filter((t) => t.requires_approval).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-600">Pending Approvals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {pendingApprovals?.length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions */}
      <div className="flex justify-end">
        <Button onClick={() => setIsCreateDialogOpen(true)} aria-label="Create new template">
          <AddIcon className="mr-2 h-4 w-4" />
          Create Template
        </Button>
      </div>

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
                  <TableHead className="text-center">Approval</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell className="font-medium">{template.template_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {template.template_type.replace("_", " ")}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {template.default_channels?.map((channel) => {
                          const Icon = channelIcons[channel] || MailOutlineIcon;
                          return (
                            <Icon
                              key={channel}
                              className="h-4 w-4 text-muted-foreground"
                              title={channel}
                            />
                          );
                        })}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {template.requires_approval ? (
                        <Badge variant="secondary">Required</Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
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
            <div className="text-center py-12 text-muted-foreground">
              <MailOutlineIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No templates yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsCreateDialogOpen(true)}
                aria-label="Create your first template"
              >
                Create your first template
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Create Template</DialogTitle>
            <DialogDescription>
              Create a new standardized message template
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4 max-h-[60vh] overflow-y-auto">
            <div className="space-y-2">
              <Label htmlFor="name">Template Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Monthly Fee Reminder"
                value={formData.template_name}
                onChange={(e) => setFormData({ ...formData, template_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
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
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject (for email)</Label>
              <Input
                id="subject"
                placeholder="e.g., Fee Payment Reminder for {{student_name}}"
                value={formData.subject_template}
                onChange={(e) => setFormData({ ...formData, subject_template: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="body">Message Body *</Label>
              <Textarea
                id="body"
                placeholder="Use {{variables}} for dynamic content"
                rows={4}
                value={formData.body_template}
                onChange={(e) => setFormData({ ...formData, body_template: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Available variables: {"{{student_name}}"}, {"{{parent_name}}"}, {"{{amount}}"}, {"{{due_date}}"}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Default Channels</Label>
              <div className="flex gap-4 mt-2">
                {channels.map((channel) => {
                  const Icon = channelIcons[channel];
                  return (
                    <div key={channel} className="flex items-center space-x-2">
                      <Checkbox
                        id={channel}
                        checked={formData.default_channels.includes(channel)}
                        onCheckedChange={() => toggleChannel(channel)}
                      />
                      <label htmlFor={channel} className="flex items-center gap-1 text-sm">
                        <Icon className="h-4 w-4" />
                        <span className="capitalize">{channel}</span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="approval"
                checked={formData.requires_approval}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, requires_approval: !!checked })
                }
              />
              <label htmlFor="approval" className="text-sm">
                Require approval before sending
              </label>
            </div>
          </div>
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
    </div>
  );
}
