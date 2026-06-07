import { useState } from "react";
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
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface MessageTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  category: string;
  variables: string[];
}

export function MessageTemplates() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<MessageTemplate[]>([
    {
      id: "1",
      name: "Fee Reminder",
      subject: "Fee Payment Reminder",
      body: "Dear {parent_name}, This is a reminder that the fee payment for {student_name} is due on {due_date}. Amount: {amount}",
      category: "Finance",
      variables: ["parent_name", "student_name", "due_date", "amount"],
    },
    {
      id: "2",
      name: "Absence Notification",
      subject: "Student Absence Notice",
      body: "Dear {parent_name}, {student_name} was marked absent on {date}. Please contact us if this is incorrect.",
      category: "Attendance",
      variables: ["parent_name", "student_name", "date"],
    },
    {
      id: "3",
      name: "Grade Release",
      subject: "Grades Available",
      body: "Dear {parent_name}, The grades for {term_name} are now available for {student_name}. Please log in to view the report card.",
      category: "Academic",
      variables: ["parent_name", "student_name", "term_name"],
    },
  ]);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<MessageTemplate | null>(null);
  const [newTemplate, setNewTemplate] = useState({
    name: "",
    subject: "",
    body: "",
    category: "",
  });

  const handleCreateTemplate = () => {
    if (!newTemplate.name || !newTemplate.subject || !newTemplate.body) return;

    if (editingTemplate) {
      // Update existing template
      setTemplates(templates.map(t => 
        t.id === editingTemplate.id 
          ? { ...editingTemplate, ...newTemplate, variables: extractVariables(newTemplate.body) }
          : t
      ));
      toast({
        title: "Template updated",
        description: "Your message template has been updated",
      });
    } else {
      // Create new template
      const template: MessageTemplate = {
        id: Date.now().toString(),
        ...newTemplate,
        variables: extractVariables(newTemplate.body),
      };
      setTemplates([...templates, template]);
      toast({
        title: "Template created",
        description: "Your message template has been saved",
      });
    }

    setNewTemplate({ name: "", subject: "", body: "", category: "" });
    setEditingTemplate(null);
    setIsCreateOpen(false);
  };

  const handleEditTemplate = (template: MessageTemplate) => {
    setEditingTemplate(template);
    setNewTemplate({
      name: template.name,
      subject: template.subject,
      body: template.body,
      category: template.category,
    });
    setIsCreateOpen(true);
  };

  const extractVariables = (text: string): string[] => {
    const regex = /{([^}]+)}/g;
    const matches = text.match(regex);
    return matches ? matches.map((m) => m.slice(1, -1)) : [];
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates(templates.filter((t) => t.id !== id));
    toast({
      title: "Template deleted",
      description: "The message template has been removed",
    });
  };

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