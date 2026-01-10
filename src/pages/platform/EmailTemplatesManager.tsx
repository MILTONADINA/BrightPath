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
      case "email": return <EmailIcon className="h-4 w-4" />;
      case "sms": return <span className="text-xs">SMS</span>;
      default: return <span className="text-xs">Push</span>;
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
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
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Email Templates</h1>
            <p className="text-muted-foreground">
              Manage notification templates for emails and SMS
            </p>
          </div>
          <Button onClick={handleNew}>
            <AddIcon className="h-4 w-4 mr-2" />
            New Template
          </Button>
        </div>

        {/* Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Templates</CardTitle>
              <EmailIcon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{templates?.length || 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Email</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {templates?.filter((t) => t.type === "email").length || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">SMS</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {templates?.filter((t) => t.type === "sms").length || 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {templates?.filter((t) => t.is_active).length || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filter */}
        <div className="flex gap-2">
          <Button variant={filterType === "all" ? "default" : "outline"} onClick={() => setFilterType("all")}>
            All
          </Button>
          <Button variant={filterType === "email" ? "default" : "outline"} onClick={() => setFilterType("email")}>
            Email
          </Button>
          <Button variant={filterType === "sms" ? "default" : "outline"} onClick={() => setFilterType("sms")}>
            SMS
          </Button>
        </div>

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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTemplates?.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell className="font-medium">{template.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="gap-1">
                        {getTypeIcon(template.type)}
                        {template.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="capitalize">{template.category}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {template.variables.slice(0, 3).map((v) => (
                          <Badge key={v} variant="secondary" className="text-xs">
                            {v}
                          </Badge>
                        ))}
                        {template.variables.length > 3 && (
                          <Badge variant="secondary" className="text-xs">
                            +{template.variables.length - 3}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={template.is_active ? "default" : "secondary"}>
                        {template.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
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
                            className="text-destructive"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingTemplate?.id.startsWith("template-") ? "New" : "Edit"} Template</DialogTitle>
            </DialogHeader>

            {editingTemplate && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={editingTemplate.name}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                      placeholder="Template name"
                    />
                  </div>
                  <div className="space-y-2">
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
                  </div>
                </div>

                {editingTemplate.type === "email" && (
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <Input
                      value={editingTemplate.subject}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, subject: e.target.value })}
                      placeholder="Email subject"
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Body</Label>
                  <Textarea
                    value={editingTemplate.body}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                    placeholder="Template body. Use {{variable}} for dynamic content."
                    rows={8}
                  />
                  <p className="text-xs text-muted-foreground">
                    Available variables: {"{{user_name}}"}, {"{{school_name}}"}, {"{{student_name}}"}, {"{{amount}}"}, {"{{date}}"}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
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
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={editingTemplate.is_active}
                      onChange={(e) => setEditingTemplate({ ...editingTemplate, is_active: e.target.checked })}
                      className="h-4 w-4"
                      aria-label="Template active status"
                    />
                    <Label htmlFor="is_active">Active</Label>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saveMutation.isPending}>
                {saveMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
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
              <div className="space-y-4">
                {selectedTemplate.type === "email" && (
                  <div className="space-y-2">
                    <Label>Subject</Label>
                    <div className="p-3 bg-muted rounded">{selectedTemplate.subject}</div>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Body</Label>
                  <div className="p-3 bg-muted rounded whitespace-pre-wrap">{selectedTemplate.body}</div>
                </div>
                <div className="space-y-2">
                  <Label>Variables</Label>
                  <div className="flex flex-wrap gap-1">
                    {selectedTemplate.variables.map((v) => (
                      <Badge key={v} variant="outline">
                        {`{{${v}}}`}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </DashboardLayout>
  );
}
