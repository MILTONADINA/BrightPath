/**
 * Report Templates
 * Manage reusable analytics report templates
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import DescriptionIcon from "@mui/icons-material/Description";
import DeleteIcon from "@mui/icons-material/Delete";
import LockIcon from "@mui/icons-material/Lock";
import PublicIcon from "@mui/icons-material/Public";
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
import { CreateReportTemplateDialog, DeleteReportTemplateDialog } from "./ReportTemplateDialogs";
import { useReportTemplates } from "@/hooks/useReportTemplates";
import { format } from "date-fns";
import { IconButton, Tooltip } from "@mui/material";

import Box from "@mui/material/Box";

const reportTypeColors: Record<string, string> = {
  finance: "bg-green-100 text-green-800",
  academic: "bg-blue-100 text-blue-800",
  attendance: "bg-purple-100 text-purple-800",
  enrollment: "bg-orange-100 text-orange-800",
  custom: "bg-gray-100 text-gray-800",
};

export default function ReportTemplates() {

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    report_type: "custom" as "finance" | "academic" | "attendance" | "enrollment" | "custom",
    is_public: false,
  });

  const {
    templates,
    isLoading,
    error,
    createTemplate,
    deleteTemplate,
    isCreating,
  } = useReportTemplates();

  const handleCreate = () => {
    if (!formData.name) {
      return;
    }

    createTemplate({
      name: formData.name,
      description: formData.description || null,
      report_type: formData.report_type,
      organization_id: null,
      query_config: {},
      visualization_config: {},
      filters: {},
      is_public: formData.is_public,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const handleDelete = () => {
    if (deleteTemplateId) {
      deleteTemplate(deleteTemplateId);
      setDeleteTemplateId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      report_type: "custom",
      is_public: false,
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Report Templates"
        description="Manage reusable analytics report configurations"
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
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Finance</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {templates?.filter((t) => t.report_type === "finance").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Academic</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {templates?.filter((t) => t.report_type === "academic").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'secondary.main' }}>Attendance</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>
              {templates?.filter((t) => t.report_type === "attendance").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Template
        </Button>
      </Box>

      {/* Templates Table */}
      <Card>
        <CardHeader>
          <CardTitle>Report Templates</CardTitle>
          <CardDescription>Create and manage report configurations</CardDescription>
        </CardHeader>
        <CardContent>
          {templates && templates.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Visibility</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{template.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>
                      {template.description || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge className={reportTypeColors[template.report_type]}>
                        {template.report_type}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {template.is_public ? (
                        <PublicIcon sx={{ height: 16, width: 16, color: 'success.main', mx: 'auto' }} />
                      ) : (
                        <LockIcon sx={{ height: 16, width: 16, color: 'text.disabled', mx: 'auto' }} />
                      )}
                    </TableCell>
                    <TableCell>
                      {format(new Date(template.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Delete Template">
                        <IconButton
                          sx={{ color: 'error.main' }}
                          onClick={() => setDeleteTemplateId(template.id)}
                          aria-label="Delete template"
                          size="small"
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <DescriptionIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
              <p>No report templates yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsCreateDialogOpen(true)}
              >
                Create your first template
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <CreateReportTemplateDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleCreate}
        isCreating={isCreating}
      />

      {/* Delete Confirmation */}
      <DeleteReportTemplateDialog
        deleteTemplateId={deleteTemplateId}
        onClose={() => setDeleteTemplateId(null)}
        onDelete={handleDelete}
      />
    </Box>
  );
}
