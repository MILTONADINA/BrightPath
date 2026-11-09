import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import {
  fetchMessageTemplates,
  createMessageTemplate,
  updateMessageTemplate,
  deleteMessageTemplate,
  type MessageTemplate as ApiMessageTemplate,
} from "@/lib/api/financial";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ErrorState } from "@/components/shared/ErrorState";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

const extractVariables = (text: string): string[] => {
  const regex = /{([^}]+)}/g;
  const matches = text.match(regex);
  return matches ? matches.map((m) => m.slice(1, -1)) : [];
};

export function MessageTemplates() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: templatePage, isLoading, error, refetch } = useQuery({
    queryKey: ["message-templates"],
    queryFn: () => fetchMessageTemplates(),
  });
  const templates = templatePage?.data ?? [];

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["message-templates"] });

  const createMutation = useMutation({
    mutationFn: createMessageTemplate,
    onSuccess: () => {
      void invalidate();
      toast({ title: "Template created", description: "Your message template has been saved" });
    },
    onError: (error: Error) =>
      toast({ title: "Failed to save template", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: Partial<ApiMessageTemplate> }) =>
      updateMessageTemplate(id, updates),
    onSuccess: () => {
      void invalidate();
      toast({ title: "Template updated", description: "Your message template has been updated" });
    },
    onError: (error: Error) =>
      toast({ title: "Failed to update template", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMessageTemplate,
    onSuccess: () => {
      void invalidate();
      toast({ title: "Template deleted", description: "The message template has been removed" });
    },
    onError: (error: Error) =>
      toast({ title: "Failed to delete template", description: error.message, variant: "destructive" }),
  });

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ApiMessageTemplate | null>(null);
  const [newTemplate, setNewTemplate] = useState({
    name: "",
    subject: "",
    body: "",
    category: "",
  });

  const handleCreateTemplate = () => {
    if (!newTemplate.name || !newTemplate.subject || !newTemplate.body) return;
    const variables = extractVariables(newTemplate.body);

    if (editingTemplate) {
      updateMutation.mutate({
        id: editingTemplate.id,
        updates: { ...newTemplate, variables },
      });
    } else {
      createMutation.mutate({
        name: newTemplate.name,
        type: "email",
        category: newTemplate.category,
        subject: newTemplate.subject,
        body: newTemplate.body,
        variables,
        is_default: false,
      });
    }

    setNewTemplate({ name: "", subject: "", body: "", category: "" });
    setEditingTemplate(null);
    setIsCreateOpen(false);
  };

  const handleEditTemplate = (template: ApiMessageTemplate) => {
    setEditingTemplate(template);
    setNewTemplate({
      name: template.name,
      subject: template.subject ?? "",
      body: template.body,
      category: template.category ?? "",
    });
    setIsCreateOpen(true);
  };

  const handleDeleteTemplate = (id: string) => {
    deleteMutation.mutate(id);
  };

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Message templates unavailable"
        retry={() => void refetch()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Message Templates</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            Create reusable message templates with dynamic variables
          </Box>
        </Box>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent sx={{ maxWidth: '2xl' }}>
            <DialogHeader>
              <DialogTitle>{editingTemplate ? "Edit" : "Create"} Message Template</DialogTitle>
              <DialogDescription>
                Use {`{variable_name}`} for dynamic content
              </DialogDescription>
            </DialogHeader>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="template-name">Template Name</Label>
                <Input
                  id="template-name"
                  placeholder="e.g., Fee Reminder"
                  value={newTemplate.name}
                  onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  placeholder="e.g., Finance, Academic"
                  value={newTemplate.category}
                  onChange={(e) => setNewTemplate({ ...newTemplate, category: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="subject">Subject Line</Label>
                <Input
                  id="subject"
                  placeholder="Email subject"
                  value={newTemplate.subject}
                  onChange={(e) => setNewTemplate({ ...newTemplate, subject: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="body">Message Body</Label>
                <Textarea
                  id="body"
                  placeholder="Type your message here... Use {variable_name} for dynamic content"
                  value={newTemplate.body}
                  onChange={(e) => setNewTemplate({ ...newTemplate, body: e.target.value })}
                  rows={6}
                />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                <Button variant="outline" onClick={() => {
                  setIsCreateOpen(false);
                  setEditingTemplate(null);
                  setNewTemplate({ name: "", subject: "", body: "", category: "" });
                }}>
                  Cancel
                </Button>
                <Button onClick={handleCreateTemplate}>
                  {editingTemplate ? "Update" : "Create"} Template
                </Button>
              </Box>
            </Box>
          </DialogContent>
        </Dialog>
      </Box>

      {templatePage?.meta.hasMore ? (
        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
          Showing the newest {templates.length} of {templatePage.meta.total} templates.
        </Box>
      ) : null}
      <Box sx={{ display: 'grid', gap: 2 }}>
        {templates.map((template) => (
          <Card key={template.id}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <DescriptionIcon sx={{ height: 20, width: 20 }} />
                    {template.name}
                  </CardTitle>
                  <CardDescription>{template.subject}</CardDescription>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Badge variant="outline">{template.category}</Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleEditTemplate(template)}
                    aria-label={`Edit ${template.name}`}
                  >
                    <EditIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteTemplate(template.id)}
                    aria-label={`Delete ${template.name}`}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>{template.body}</Box>
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {template.variables.map((variable) => (
                    <Badge key={variable} variant="secondary">
                      {`{${variable}}`}
                    </Badge>
                  ))}
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>
    </Box>
  );
}
