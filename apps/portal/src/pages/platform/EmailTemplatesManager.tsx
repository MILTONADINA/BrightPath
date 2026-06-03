/**
 * Email Templates Manager
 * Platform Admin - Manage email/notification templates
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import AddIcon from "@mui/icons-material/Add";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
  useDeletePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import Box from "@mui/material/Box";
import { TemplatesStatsCards, TemplatesTable, type EmailTemplate } from "./TemplatesTable";
import { EditTemplateDialog, PreviewTemplateDialog } from "./TemplateDialogs";

const DEFAULT_TEMPLATES: EmailTemplate[] = [
  {
    id: "welcome",
    name: "Welcome Email",
    subject: "Welcome to {{school_name}}!",
    body: "Dear {{user_name}},\n\nWelcome to {{school_name}}. Your account has been created.\n\nBest regards,\n{{school_name}} Team",
    type: "email",
    category: "system",
    variables: ["user_name", "school_name"],
    is_active: true,
  },
  {
    id: "payment-reminder",
    name: "Payment Reminder",
    subject: "Payment Reminder - {{amount}} Due",
    body: "Dear {{parent_name}},\n\nThis is a reminder that {{amount}} is due for {{student_name}}.\n\nPlease make payment by {{due_date}}.",
    type: "email",
    category: "billing",
    variables: ["parent_name", "amount", "student_name", "due_date"],
    is_active: true,
  },
  {
    id: "exam-results",
    name: "Exam Results Notification",
    subject: "Exam Results Available",
    body: "Dear {{parent_name}},\n\n{{student_name}}'s exam results are now available. Login to view.",
    type: "email",
    category: "notification",
    variables: ["parent_name", "student_name"],
    is_active: true,
  },
  {
    id: "sms-attendance",
    name: "Attendance Alert SMS",
    subject: "",
    body: "{{student_name}} was marked {{status}} today at {{school_name}}.",
    type: "sms",
    category: "notification",
    variables: ["student_name", "status", "school_name"],
    is_active: true,
  },
];

export default function EmailTemplatesManager() {
  useToast();

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [filterType, setFilterType] = useState<string>("all");

  const { data: templates, isLoading, error } = usePlatformSettingsValue<EmailTemplate[]>("email_templates");
  const saveMutation = useSavePlatformSettingsArrayItem<EmailTemplate>();
  const deleteMutation = useDeletePlatformSettingsArrayItem<EmailTemplate>();

  const handleSave = () => {
    if (editingTemplate) {
      const variableMatches = editingTemplate.body.match(/\{\{(\w+)\}\}/g) || [];
      const variables = variableMatches.map((v) => v.replace(/\{\{|\}\}/g, ""));

      saveMutation.mutate({
        key: "email_templates",
        existingItems: templates || DEFAULT_TEMPLATES,
        item: { ...editingTemplate, variables: [...new Set(variables)] },
      }, {
        onSuccess: () => {
          setEditDialogOpen(false);
          setEditingTemplate(null);
        },
      });
    }
  };

  const handleNew = () => {
    setEditingTemplate({
      id: `template-${Date.now()}`,
      name: "",
      subject: "",
      body: "",
      type: "email",
      category: "notification",
      variables: [],
      is_active: true,
    });
    setEditDialogOpen(true);
  };

  const filteredTemplates = filterType === "all"
    ? templates
    : templates?.filter((t) => t.type === filterType);

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
    );
  }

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
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Email Templates</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Manage notification templates for emails and SMS
            </Box>
          </div>
          <Button onClick={handleNew}>
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            New Template
          </Button>
        </Box>

        <TemplatesStatsCards templates={templates} />

        <TemplatesTable
          templates={templates}
          filteredTemplates={filteredTemplates}
          filterType={filterType}
          onFilterTypeChange={setFilterType}
          onPreview={(template) => {
            setSelectedTemplate(template);
            setPreviewDialogOpen(true);
          }}
          onEdit={(template) => {
            setEditingTemplate({ ...template });
            setEditDialogOpen(true);
          }}
          onDelete={(id) => {
            deleteMutation.mutate({
              key: "email_templates",
              existingItems: templates || DEFAULT_TEMPLATES,
              itemId: id,
            });
          }}
        />

        <EditTemplateDialog
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          template={editingTemplate}
          onTemplateChange={setEditingTemplate}
          onSave={handleSave}
          isSaving={saveMutation.isPending}
        />

        <PreviewTemplateDialog
          open={previewDialogOpen}
          onOpenChange={setPreviewDialogOpen}
          template={selectedTemplate}
        />
      </Box>
    </DashboardLayout>
  );
}
