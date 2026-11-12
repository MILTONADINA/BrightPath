/**
 * Rubrics Management
 * Create and manage grading rubrics for standardized assessment
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { RubricFormDialog, DeleteRubricDialog } from "./RubricFormDialog";
import { useRubrics, useCreateRubric, useUpdateRubric, useDeleteRubric } from "@/hooks/useRubrics";

import Box from "@mui/material/Box";

const isRubricActive = (rubric: { is_active?: boolean | null }) => rubric.is_active === true; // no grading_rubrics.is_active column yet
export default function RubricsManagement() {

  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteRubricId, setDeleteRubricId] = useState<string | null>(null);
  const [editRubricId, setEditRubricId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    max_points: 100,
    is_template: false,
  });

  const { data: rubrics, isLoading, error, } = useRubrics();
  const createMutation = useCreateRubric();
  const updateMutation = useUpdateRubric();
  const deleteMutation = useDeleteRubric();

  const filteredRubrics = rubrics?.filter(
    (rubric) =>
      rubric.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rubric.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmit = () => {
    if (!formData.name) {
      return;
    }

    const payload = {
      name: formData.name,
      description: formData.description,
      max_points: formData.max_points,
      is_template: formData.is_template,
    };

    if (editRubricId) {
      updateMutation.mutate({ id: editRubricId, ...payload });
    } else {
      createMutation.mutate(payload);
    }

    setIsCreateDialogOpen(false);
    setEditRubricId(null);
    resetForm();
  };

  const handleDelete = () => {
    if (deleteRubricId) {
      deleteMutation.mutate(deleteRubricId);
      setDeleteRubricId(null);
    }
  };

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      max_points: 100,
      is_template: false,
    });
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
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
        title="Grading Rubrics"
        description="Create and manage standardized grading rubrics"
      />

      {/* Summary Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Rubrics</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{rubrics?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>
              {rubrics?.filter((r) => r.is_template).length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Active</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {rubrics?.filter(isRubricActive).length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search rubrics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Rubric
        </Button>
      </Box>

      {/* Rubrics Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Rubrics</CardTitle>
          <CardDescription>
            Rubrics help ensure consistent grading across assessments
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredRubrics && filteredRubrics.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Max Points</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Type</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRubrics.map((rubric) => (
                  <TableRow key={rubric.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{rubric.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>
                      {rubric.description || "-"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{rubric.max_points}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {rubric.is_template ? (
                        <Badge variant="outline" sx={{ bgcolor: 'primary.light' }}>
                          Template
                        </Badge>
                      ) : (
                        <Badge variant="outline">Custom</Badge>
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge
                        variant={isRubricActive(rubric) ? "default" : "secondary"}
                      >
                        {isRubricActive(rubric) ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Edit Rubric">
                        <IconButton size="small" onClick={() => {
                          setFormData({
                            name: rubric.name,
                            description: rubric.description || "",
                            max_points: rubric.max_points,
                            is_template: rubric.is_template ?? false,
                          });
                          setEditRubricId(rubric.id);
                          setIsCreateDialogOpen(true);
                        }} aria-label={`Edit ${rubric.name}`}>
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Duplicate Rubric">
                        <IconButton size="small" onClick={() => {
                          createMutation.mutate({
                            name: `${rubric.name} (Copy)`,
                            description: rubric.description || "",
                            max_points: rubric.max_points,
                            is_template: rubric.is_template ?? false,
                            toastMessages: {
                              success: `Duplicated "${rubric.name}"`,
                              error: `Failed to duplicate "${rubric.name}"`,
                            },
                          });
                        }} aria-label={`Duplicate ${rubric.name}`}>
                          <ContentCopyIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Rubric">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteRubricId(rubric.id)}
                          aria-label={`Delete ${rubric.name}`}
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
              <p>No rubrics created yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>
                Create rubrics to standardize your grading criteria
              </Box>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={() => setIsCreateDialogOpen(true)}
              >
                Create your first rubric
              </Button>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <RubricFormDialog
        open={isCreateDialogOpen}
        onOpenChange={setIsCreateDialogOpen}
        formData={formData}
        setFormData={setFormData}
        editRubricId={editRubricId}
        onSubmit={handleSubmit}
        isPending={createMutation.isPending || updateMutation.isPending}
        onClose={() => { setEditRubricId(null); resetForm(); }}
      />

      {/* Delete Confirmation */}
      <DeleteRubricDialog
        deleteRubricId={deleteRubricId}
        onClose={() => setDeleteRubricId(null)}
        onDelete={handleDelete}
      />
    </Box>
  );
}
