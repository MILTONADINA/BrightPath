/**
 * Templates table with stats and filter bar for EmailTemplatesManager
 */

import EmailIcon from "@mui/icons-material/Email";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import PreviewIcon from "@mui/icons-material/Preview";
import { IconButton, Tooltip } from "@mui/material";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  type: "email" | "sms" | "push";
  category: "system" | "billing" | "notification" | "marketing";
  variables: string[];
  is_active: boolean;
}

interface TemplatesTableProps {
  templates: EmailTemplate[] | undefined;
  filteredTemplates: EmailTemplate[] | undefined;
  filterType: string;
  onFilterTypeChange: (type: string) => void;
  onPreview: (template: EmailTemplate) => void;
  onEdit: (template: EmailTemplate) => void;
  onDelete: (templateId: string) => void;
}

function getTypeIcon(type: string) {
  switch (type) {
    case "email": return <EmailIcon sx={{ height: 16, width: 16 }} />;
    case "sms": return <Box component="span" sx={{ fontSize: '0.75rem' }}>SMS</Box>;
    default: return <Box component="span" sx={{ fontSize: '0.75rem' }}>Push</Box>;
  }
}

export function TemplatesStatsCards({ templates }: { templates: EmailTemplate[] | undefined }) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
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
  );
}

export function TemplatesTable({
  filteredTemplates,
  filterType,
  onFilterTypeChange,
  onPreview,
  onEdit,
  onDelete,
}: TemplatesTableProps) {
  return (
    <>
      {/* Filter */}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant={filterType === "all" ? "default" : "outline"} onClick={() => onFilterTypeChange("all")}>
          All
        </Button>
        <Button variant={filterType === "email" ? "default" : "outline"} onClick={() => onFilterTypeChange("email")}>
          Email
        </Button>
        <Button variant={filterType === "sms" ? "default" : "outline"} onClick={() => onFilterTypeChange("sms")}>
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
                        <IconButton size="small" aria-label={`Preview ${template.name}`} onClick={() => onPreview(template)}>
                          <PreviewIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit Template">
                        <IconButton size="small" aria-label={`Edit ${template.name}`} onClick={() => onEdit(template)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Template">
                        <IconButton
                          size="small"
                          aria-label={`Delete ${template.name}`}
                          onClick={() => onDelete(template.id)}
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
    </>
  );
}
