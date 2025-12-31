import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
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
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Message Templates</h3>
          <p className="text-sm text-muted-foreground">
            Create reusable message templates with dynamic variables
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <AddIcon className="mr-2 h-4 w-4" />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingTemplate ? "Edit" : "Create"} Message Template</DialogTitle>
              <DialogDescription>
                Use {`{variable_name}`} for dynamic content
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="template-name">Template Name</Label>
                <Input
                  id="template-name"
                  placeholder="e.g., Fee Reminder"
                  value={newTemplate.name}
                  onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Input
                  id="category"
                  placeholder="e.g., Finance, Academic"
                  value={newTemplate.category}
                  onChange={(e) => setNewTemplate({ ...newTemplate, category: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="subject">Subject Line</Label>
                <Input
                  id="subject"
                  placeholder="Email subject"
                  value={newTemplate.subject}
                  onChange={(e) => setNewTemplate({ ...newTemplate, subject: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="body">Message Body</Label>
                <Textarea
                  id="body"
                  placeholder="Type your message here... Use {variable_name} for dynamic content"
                  value={newTemplate.body}
                  onChange={(e) => setNewTemplate({ ...newTemplate, body: e.target.value })}
                  rows={6}
                />
              </div>
              <div className="flex justify-end gap-2">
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
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {templates.map((template) => (
          <Card key={template.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2">
                    <DescriptionIcon className="h-5 w-5" />
                    {template.name}
                  </CardTitle>
                  <CardDescription>{template.subject}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{template.category}</Badge>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => handleEditTemplate(template)}
                  >
                    <EditIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDeleteTemplate(template.id)}
                  >
                    <DeleteIcon className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="bg-muted p-3 rounded-lg">
                  <p className="text-sm">{template.body}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {template.variables.map((variable) => (
                    <Badge key={variable} variant="secondary">
                      {`{${variable}}`}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}