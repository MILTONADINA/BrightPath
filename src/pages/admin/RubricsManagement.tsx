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
import { useTranslation } from "react-i18next";

export default function RubricsManagement() {
  const { t } = useTranslation('pages');
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteRubricId, setDeleteRubricId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    max_points: 100,
    is_template: false,
  });

  const { data: rubrics, isLoading, error: rubricsError } = useRubrics();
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
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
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
    <div className="space-y-6">
      <PageHeader
        title="Grading Rubrics"
        description="Create and manage standardized grading rubrics"
      />

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Rubrics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{rubrics?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-600">Templates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {rubrics?.filter((r) => r.is_template).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {rubrics?.filter((r) => r.is_active).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Actions Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search rubrics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Create Rubric
        </Button>
      </div>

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
                  <TableHead className="text-center">Max Points</TableHead>
                  <TableHead className="text-center">Type</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRubrics.map((rubric) => (
                  <TableRow key={rubric.id}>
                    <TableCell className="font-medium">{rubric.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">
                      {rubric.description || "-"}
                    </TableCell>
                    <TableCell className="text-center">{rubric.max_points}</TableCell>
                    <TableCell className="text-center">
                      {rubric.is_template ? (
                        <Badge variant="outline" className="bg-blue-50">
                          Template
                        </Badge>
                      ) : (
                        <Badge variant="outline">Custom</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant={rubric.is_active ? "default" : "secondary"}
                      >
                        {rubric.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Tooltip title="Edit Rubric">
                        <IconButton size="small" onClick={() => {}} aria-label={`Edit ${rubric.name}`}>
                          <EditIcon className="h-4 w-4" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Duplicate Rubric">
                        <IconButton size="small" onClick={() => {}} aria-label={`Duplicate ${rubric.name}`}>
                          <ContentCopyIcon className="h-4 w-4" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete Rubric">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => setDeleteRubricId(rubric.id)}
                          aria-label={`Delete ${rubric.name}`}
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <p>No rubrics created yet</p>
              <p className="text-sm mt-2">
                Create rubrics to standardize your grading criteria
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                Create your first rubric
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Rubric</DialogTitle>
            <DialogDescription>
              Create a new grading rubric. You can add criteria after creation.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Rubric Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Essay Writing Rubric"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="What does this rubric assess?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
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
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Save as Template</Label>
                <p className="text-sm text-muted-foreground">
                  Templates can be reused across courses
                </p>
              </div>
              <Switch
                checked={formData.is_template}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_template: checked })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Rubric"}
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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
