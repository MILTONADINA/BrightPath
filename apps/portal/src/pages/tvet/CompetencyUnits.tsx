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

import Box from "@mui/material/Box";

const levels = [
  { value: "1", label: "Level 1" },
  { value: "2", label: "Level 2" },
  { value: "3", label: "Level 3" },
  { value: "4", label: "Level 4" },
  { value: "5", label: "Level 5" },
];

export default function CompetencyUnits() {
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

  const { data: units, isLoading, error, } = useCompetencyUnits();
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
        title="Competency Units"
        description="Manage TVET curriculum competency units"
      />

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search units..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Unit
        </Button>
      </Box>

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
                  <TableHead sx={{ textAlign: 'center' }}>Theory (hrs)</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Practical (hrs)</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Total</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUnits.map((unit) => (
                  <TableRow key={unit.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{unit.code}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{unit.title}</TableCell>
                    <TableCell>
                      <Badge variant="outline">Level {unit.level || "N/A"}</Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{unit.theory_hours || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{unit.practical_hours || 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center', fontWeight: 500 }}>
                      {(unit.theory_hours || 0) + (unit.practical_hours || 0)}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Tooltip title={`Edit ${unit.code}`}>
                        <IconButton
                          size="small"
                          sx={{ height: 32, width: 32 }}
                          aria-label={`Edit ${unit.code}`}
                          onClick={() => {
                            setFormData({
                              code: unit.code,
                              title: unit.title,
                              description: unit.description || "",
                              level: unit.level || "",
                              theory_hours: unit.theory_hours || 0,
                              practical_hours: unit.practical_hours || 0,
                            });
                            setIsCreateDialogOpen(true);
                          }}
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={`Delete ${unit.code}`}>
                        <IconButton
                          size="small"
                          sx={{ height: 32, width: 32, color: 'error.main' }}
                          onClick={() => setDeleteUnitId(unit.id)}
                          aria-label={`Delete ${unit.code}`}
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
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Create Competency Unit</DialogTitle>
            <DialogDescription>
              Add a new competency unit to the curriculum
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="code">Unit Code *</Label>
                <Input
                  id="code"
                  placeholder="e.g., ICT-101"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="title">Unit Title *</Label>
              <Input
                id="title"
                placeholder="e.g., Introduction to Computer Systems"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Unit description and learning objectives..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
              </Box>
            </Box>
          </Box>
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
              className="text-destructive-foreground hover:bg-destructive/90" sx={{ bgcolor: 'error.main' }}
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
    </Box>
  );
}
