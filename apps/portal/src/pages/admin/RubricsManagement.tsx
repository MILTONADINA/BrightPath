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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useRubrics, useCreateRubric, useDeleteRubric } from "@/hooks/useRubrics";
import { toast } from "sonner";

import Box from "@mui/material/Box";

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
  const deleteMutation = useDeleteRubric();

  const filteredRubrics = rubrics?.filter(
    (rubric) =>
      rubric.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rubric.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    if (!formData.name) {
      return;
    }

    createMutation.mutate({
      name: formData.name,
      description: formData.description,
      max_points: formData.max_points,
      is_template: formData.is_template,
    });

    setIsCreateDialogOpen(false);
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
              {rubrics?.filter((r) => r.is_active).length || 0}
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
                        variant={rubric.is_active ? "default" : "secondary"}
                      >
                        {rubric.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title="Edit Rubric">
                        <IconButton size="small" onClick={() => {
                          setFormData({
                            name: rubric.name,
                            description: rubric.description || "",
                            max_points: rubric.max_points,
                            is_template: rubric.is_template,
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
                            is_template: rubric.is_template,
                          });
                          toast.success(`Duplicated "${rubric.name}"`);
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
      <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
        setIsCreateDialogOpen(open);
        if (!open) { setEditRubricId(null); resetForm(); }
      }}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>{editRubricId ? "Edit Rubric" : "Create Rubric"}</DialogTitle>
            <DialogDescription>
              {editRubricId ? "Update the rubric details below." : "Create a new grading rubric. You can add criteria after creation."}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Rubric Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Essay Writing Rubric"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this rubric assess?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="maxPoints">Maximum Points</Label>
              <Input
                id="maxPoints"
                type="number"
                min={1}
                max={1000}
                value={formData.max_points}
                onChange={(e) =>
                  setFormData({ ...formData, max_points: parseInt(e.target.value) || 100 })
                }
              />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Save as Template</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Templates can be reused across courses
                </Box>
              </Box>
              <Switch
                checked={formData.is_template}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_template: checked })
                }
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : editRubricId ? "Save Changes" : "Create Rubric"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteRubricId} onOpenChange={() => setDeleteRubricId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Rubric?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the rubric
              and all its criteria.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Box>
  );
}
