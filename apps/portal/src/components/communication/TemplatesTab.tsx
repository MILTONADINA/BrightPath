import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface MessageTemplate {
  id: string;
  name: string;
  type: string;
  content: string;
  category: string;
  created: string;
}

export function TemplatesTab() {
  const { locale } = useTenantConfig();
  const [templates, setTemplates] = useState<MessageTemplate[]>([
    {
      id: "1",
      name: "Fee Reminder",
      type: "sms",
      content: "Dear Parent, this is a reminder that your child's fee payment of KES {amount} is due on {due_date}. Please make payment to avoid penalties.",
      category: "Financial",
      created: "2024-01-15",
    },
    {
      id: "2",
      name: "Parent Meeting",
      type: "email",
      content: "Dear Parent, we would like to invite you to a parent-teacher meeting on {date} at {time}. Your presence is important for your child's academic progress.",
      category: "Academic",
      created: "2024-01-14",
    },
    {
      id: "3",
      name: "Attendance Alert",
      type: "whatsapp",
      content: "Dear Parent, your child {student_name} was absent today ({date}). Please confirm if this was planned and provide a reason if necessary.",
      category: "Attendance",
      created: "2024-01-13",
    },
  ]);

  const [newTemplate, setNewTemplate] = useState({
    name: "",
    type: "sms",
    content: "",
    category: "General",
  });

  const [isCreating, setIsCreating] = useState(false);

  const handleCreateTemplate = () => {
    if (newTemplate.name && newTemplate.content) {
      const template = {
        id: Date.now().toString(),
        ...newTemplate,
        // INV-TIME-001: the created day is a tenant calendar day.
        created: tenantToday(locale.timezone),
      };
      setTemplates([...templates, template]);
      setNewTemplate({ name: "", type: "sms", content: "", category: "General" });
      setIsCreating(false);
    }
  };

  const handleDeleteTemplate = (id: string) => {
    setTemplates(templates.filter(t => t.id !== id));
  };

  const handleCopyTemplate = (template: MessageTemplate) => {
    setNewTemplate({
      name: `${template.name} (Copy)`,
      type: template.type,
      content: template.content,
      category: template.category,
    });
    setIsCreating(true);
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "sms":
        return "default";
      case "email":
        return "secondary";
      case "whatsapp":
        return "default";
      default:
        return "outline";
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Create New Template */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Message Templates
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!isCreating ? (
            <Button onClick={() => setIsCreating(true)}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Create New Template
            </Button>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="templateName">Template Name</Label>
                  <Input
                    id="templateName"
                    value={newTemplate.name}
                    onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                    placeholder="Enter template name"
                  />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="templateType">Type</Label>
                  <Box component="select"
                    id="templateType"
                    value={newTemplate.type}
                    onChange={(e) => setNewTemplate({ ...newTemplate, type: e.target.value })}
                    sx={{ width: '100%', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  >
                    <option value="sms">SMS</option>
                    <option value="email">Email</option>
                    <option value="whatsapp">WhatsApp</option>
                  </Box>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="templateContent">Message Content</Label>
                <Textarea
                  id="templateContent"
                  value={newTemplate.content}
                  onChange={(e) => setNewTemplate({ ...newTemplate, content: e.target.value })}
                  placeholder="Enter your message template here. Use {variable} for dynamic content."
                  rows={4}
                />
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Use variables like student_name, amount, date for dynamic content
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="templateCategory">Category</Label>
                <Input
                  id="templateCategory"
                  value={newTemplate.category}
                  onChange={(e) => setNewTemplate({ ...newTemplate, category: e.target.value })}
                  placeholder="e.g., Financial, Academic, Attendance"
                />
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button onClick={handleCreateTemplate}>
                  <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                  Create Template
                </Button>
                <Button variant="outline" onClick={() => setIsCreating(false)}>
                  Cancel
                </Button>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Templates List */}
      <Card>
        <CardHeader>
          <CardTitle>Existing Templates</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Content Preview</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {templates.map((template) => (
                <TableRow key={template.id}>
                  <TableCell sx={{ fontWeight: 500 }}>{template.name}</TableCell>
                  <TableCell>
                    <Badge variant={getTypeColor(template.type)}>
                      {template.type.toUpperCase()}
                    </Badge>
                  </TableCell>
                  <TableCell>{template.category}</TableCell>
                  <TableCell sx={{ maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {template.content.substring(0, 50)}...
                  </TableCell>
                  <TableCell>{template.created}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button variant="outline" size="sm">
                        <EditIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleCopyTemplate(template)}
                      >
                        <ContentCopyIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => handleDeleteTemplate(template.id)}
                      >
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Box>
  );
}
