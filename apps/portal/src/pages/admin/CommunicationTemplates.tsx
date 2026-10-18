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
import { CreateTemplateDialog } from "./CreateTemplateDialog";
import { useCommunicationTemplates } from "@/hooks/useCommunicationTemplates";
import type { CommunicationTemplate } from "@/types/communication";
import { format } from "date-fns";

import Box from "@mui/material/Box";

const channelIcons: Record<string, React.ElementType> = {
  email: MailOutlineIcon,
  sms: SmsIcon,
  whatsapp: WhatsAppIcon,
  push: NotificationsIcon,
};

const templateTypes: Array<{ id: CommunicationTemplate["template_type"]; label: string }> = [
  { id: "reminder", label: "Reminder" },
  { id: "alert", label: "Alert" },
  { id: "announcement", label: "Announcement" },
  { id: "newsletter", label: "Newsletter" },
  { id: "emergency", label: "Emergency" },
];

const channels = ["email", "sms", "whatsapp", "push"];

export default function CommunicationTemplates() {

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState<{
    template_name: string;
    template_type: CommunicationTemplate["template_type"];
    subject_template: string;
    body_template: string;
    default_channels: string[];
    requires_approval: boolean;
    is_active: boolean;
  }>({
    template_name: "",
    template_type: "announcement",
    subject_template: "",
    body_template: "",
    default_channels: [] as string[],
    requires_approval: false,
    is_active: true,
  });

  const { templates, pendingApprovals, isLoading, createTemplate, isCreating, error, refetch } =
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
      template_type: "announcement",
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
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }

  // INV-TRUTH-001: failed template/approval reads remain retryable before zero KPIs or creation.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void refetch(); }}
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
      <CreateTemplateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        templateTypes={templateTypes}
        channels={channels}
        channelIcons={channelIcons}
        onSubmit={handleCreate}
        isCreating={isCreating}
        toggleChannel={toggleChannel}
      />
    </Box>
  );
}
