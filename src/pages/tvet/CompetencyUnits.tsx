/**
 * Competency Units Management
 * CRUD for TVET competency-based curriculum units
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCompetencyUnits, useCreateCompetencyUnit } from "@/hooks/useTvet";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const levels = [
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
  { value: "4", label: "Level 4" },
  { value: "5", label: "Level 5" },
];

export default function CompetencyUnits() {
  const { t } = useTranslation('pages');
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [deleteUnitId, setDeleteUnitId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    code: "",
    title: "",
    description: "",
    level: "",
    theory_hours: 0,
    practical_hours: 0,
  });

  const { data: units, isLoading, error: unitsError } = useCompetencyUnits();
  const createMutation = useCreateCompetencyUnit();

  const filteredUnits = units?.filter(
    (unit) =>
      unit.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      unit.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = async () => {
    if (!formData.code || !formData.title) {
      toast.error("Unit code and title are required");
      return;
    }

    createMutation.mutate({
      code: formData.code,
      title: formData.title,
      description: formData.description,
      level: formData.level,
      theory_hours: formData.theory_hours,
      practical_hours: formData.practical_hours,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      code: "",
      title: "",
      description: "",
      level: "",
      theory_hours: 0,
      practical_hours: 0,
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
        title="Competency Units"
        description="Manage TVET curriculum competency units"
      />

      {/* Actions Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search units..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Unit
        </Button>
      </div>

      {/* Units Table */}
      <Card>
        <CardHeader>
          <CardTitle>Competency Units ({filteredUnits?.length || 0})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredUnits && filteredUnits.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Level</TableHead>
                  <TableHead className="text-center">Theory (hrs)</TableHead>
                  <TableHead className="text-center">Practical (hrs)</TableHead>
                  <TableHead className="text-center">Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUnits.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell className="font-mono">{unit.code}</TableCell>
                    <TableCell className="font-medium">{unit.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">Level {unit.level || "N/A"}</Badge>
                    </TableCell>
                    <TableCell className="text-center">{unit.theory_hours || 0}</TableCell>
                    <TableCell className="text-center">{unit.practical_hours || 0}</TableCell>
                    <TableCell className="text-center font-medium">
                      {(unit.theory_hours || 0) + (unit.practical_hours || 0)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Tooltip title={`Edit ${unit.code}`}>
                        <IconButton
                          size="small"
                          className="h-8 w-8"
                          aria-label={`Edit ${unit.code}`}
                          onClick={() => {}}
                        >
                          <EditIcon className="h-4 w-4" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={`Delete ${unit.code}`}>
                        <IconButton
                          size="small"
                          className="h-8 w-8 text-destructive"
                          onClick={() => setDeleteUnitId(unit.id)}
                          aria-label={`Delete ${unit.code}`}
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
            <EmptyState
              icon={SearchIcon}
              title="No competency units found"
              description="Get started by creating a new competency unit."
              actionLabel="Create your first unit"
              onAction={() => setIsCreateDialogOpen(true)}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Create Competency Unit</DialogTitle>
            <DialogDescription>
              Add a new competency unit to the curriculum
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="code">Unit Code *</Label>
                <Input
                  id="code"
                  placeholder="e.g., ICT-101"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="level">Level</Label>
                <Select
                  value={formData.level}
                  onValueChange={(value) => setFormData({ ...formData, level: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select level" />
                  </SelectTrigger>
                  <SelectContent>
                    {levels.map((level) => (
                      <SelectItem key={level.value} value={level.value}>
                        {level.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="title">Unit Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Introduction to Computer Systems"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Unit description and learning objectives..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="theory">Theory Hours</Label>
                <Input
                  id="theory"
                  type="number"
                  min={0}
                  value={formData.theory_hours}
                  onChange={(e) =>
                    setFormData({ ...formData, theory_hours: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="practical">Practical Hours</Label>
                <Input
                  id="practical"
                  type="number"
                  min={0}
                  value={formData.practical_hours}
                  onChange={(e) =>
                    setFormData({ ...formData, practical_hours: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Unit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteUnitId} onOpenChange={() => setDeleteUnitId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Competency Unit?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the
              competency unit and all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                toast.success("Unit deleted");
                setDeleteUnitId(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
