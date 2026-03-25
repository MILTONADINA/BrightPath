/**
 * Email Templates Manager
 * Platform Admin - Manage email/notification templates
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import EmailIcon from "@mui/icons-material/Email";
import AddIcon from "@mui/icons-material/Add";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PreviewIcon from "@mui/icons-material/Preview";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsArrayItem,
  useDeletePlatformSettingsArrayItem,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  type: "email" | "sms" | "push";
  category: "system" | "billing" | "notification" | "marketing";
  variables: string[];
  is_active: boolean;
}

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
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [filterType, setFilterType] = useState<string>("all");

  // Use hooks instead of inline Supabase calls
  const { data: templates, isLoading, error: templatesError } = usePlatformSettingsValue<EmailTemplate[]>("email_templates");
  const saveMutation = useSavePlatformSettingsArrayItem<EmailTemplate>();
  const deleteMutation = useDeletePlatformSettingsArrayItem<EmailTemplate>();

  const handleSave = () => {
    if (editingTemplate) {
      // Extract variables from template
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

  const handleDelete = (templateId: string) => {
    deleteMutation.mutate({
      key: "email_templates",
      existingItems: templates || DEFAULT_TEMPLATES,
      itemId: templateId,
    });
  };


  const handleEdit = (template: EmailTemplate) => {
    setEditingTemplate({ ...template });
    setEditDialogOpen(true);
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

  const handlePreview = (template: EmailTemplate) => {
    setSelectedTemplate(template);
    setPreviewDialogOpen(true);
  };



  const filteredTemplates = filterType === "all"
    ? templates
    : templates?.filter((t) => t.type === filterType);

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "email": return <EmailIcon sx={{ height: 16, width: 16 }} />;
      case "sms": return <Box component="span" sx={{ fontSize: '0.75rem' }}>SMS</Box>;
      default: return <Box component="span" sx={{ fontSize: '0.75rem' }}>Push</Box>;
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
        </Box>
      </DashboardLayout>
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

        {/* Stats */}
        <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Templates</CardTitle>
              <EmailIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{templates?.length || 0}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Email</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {templates?.filter((t) => t.type === "email").length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {templates?.filter((t) => t.type === "sms").length || 0}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
                {templates?.filter((t) => t.is_active).length || 0}
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Filter */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant={filterType === "all" ? "default" : "outline"} onClick={() => setFilterType("all")}>
            All
          </Button>
          <Button variant={filterType === "email" ? "default" : "outline"} onClick={() => setFilterType("email")}>
            Email
          </Button>
          <Button variant={filterType === "sms" ? "default" : "outline"} onClick={() => setFilterType("sms")}>
            SMS
          </Button>
        </Box>

        {/* Templates Table */}
        <Card>
          <CardHeader>
            <CardTitle>Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Variables</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTemplates?.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{template.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" sx={{ gap: 0.5 }}>
                        {getTypeIcon(template.type)}
                        {template.type}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{template.category}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                        {template.variables.slice(0, 3).map((v) => (
                          <Badge key={v} variant="secondary" sx={{ fontSize: '0.75rem' }}>
                            {v}
                          </Badge>
                        ))}
                        {template.variables.length > 3 && (
                          <Badge variant="secondary" sx={{ fontSize: '0.75rem' }}>
                            +{template.variables.length - 3}
                          </Badge>
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Badge variant={template.is_active ? "default" : "secondary"}>
                        {template.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Tooltip title="Preview Template">
                          <IconButton size="small" onClick={() => handlePreview(template)}>
                            <PreviewIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit Template">
                          <IconButton size="small" onClick={() => handleEdit(template)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete Template">
                          <IconButton
                            size="small"
                            onClick={() => handleDelete(template.id)}
                            sx={{ color: 'error.main' }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent sx={{ maxWidth: '2xl' }}>
            <DialogHeader>
              <DialogTitle>{editingTemplate?.id.startsWith("template-") ? "New" : "Edit"} Template</DialogTitle>
            </DialogHeader>

            {editingTemplate && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Name</Label>
                    <Input
                      value={editingTemplate.name}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      placeholder="Template name"
                    />
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Type</Label>
                    <Select
                      value={editingTemplate.type}
                      onValueChange={(v) => setEditingTemplate({ ...editingTemplate, type: v as EmailTemplate["type"] })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="email">Email</SelectItem>
                        <SelectItem value="sms">SMS</SelectItem>
                        <SelectItem value="push">Push Notification</SelectItem>
                      </SelectContent>
                    </Select>
                  </Box>
                </Box>

                {editingTemplate.type === "email" && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Subject</Label>
                    <Input
                      value={editingTemplate.subject}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                      placeholder="Email subject"
                    />
                  </Box>
                )}

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Body</Label>
                  <Textarea
                    value={editingTemplate.body}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                    placeholder="Template body. Use {{variable}} for dynamic content."
                    rows={8}
                  />
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Available variables: {"{{user_name}}"}, {"{{school_name}}"}, {"{{student_name}}"}, {"{{amount}}"}, {"{{date}}"}
                  </Box>
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Category</Label>
                    <Select
                      value={editingTemplate.category}
                      onValueChange={(v) => setEditingTemplate({ ...editingTemplate, category: v as EmailTemplate["category"] })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="system">System</SelectItem>
                        <SelectItem value="billing">Billing</SelectItem>
                        <SelectItem value="notification">Notification</SelectItem>
                        <SelectItem value="marketing">Marketing</SelectItem>
                      </SelectContent>
                    </Select>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 3 }}>
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={editingTemplate.is_active}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, is_active: e.target.checked })}
                      sx={{ height: 16, width: 16 }}
                      aria-label="Template active status"
                    />
                    <Label htmlFor="is_active">Active</Label>
                  </Box>
                </Box>
              </Box>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
                Save Template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Preview Dialog */}
        <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Template Preview</DialogTitle>
              <DialogDescription>{selectedTemplate?.name}</DialogDescription>
            </DialogHeader>
            {selectedTemplate && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {selectedTemplate.type === "email" && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label>Subject</Label>
                    <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>{selectedTemplate.subject}</Box>
                  </Box>
                )}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Body</Label>
                  <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 1, whiteSpace: 'pre-wrap' }}>{selectedTemplate.body}</Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Variables</Label>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {selectedTemplate.variables.map((v) => (
                      <Badge key={v} variant="outline">
                        {`{{${v}}}`}
                      </Badge>
                    ))}
                  </Box>
                </Box>
              </Box>
            )}
          </DialogContent>
        </Dialog>
      </Box>
    </DashboardLayout>
  );
}
