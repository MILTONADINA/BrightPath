/**
 * Assessments Manager - Exam Officer
 * Create, edit, delete assessments across classes
 * 
 * Features:
 * - List all assessments with filtering by term, type
 * - Create new assessments
 * - Edit assessment details
 * - Delete assessments (if no grades attached)
 * - Bulk publish unpublished assessments
 */

import { useState } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteIcon from "@mui/icons-material/Delete";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";
import {
  useTermsForManager,
  useAssessmentsForManager,
  useCreateAssessment,
  useUpdateAssessment,
  useDeleteAssessment,
  useBulkPublishAssessments,
} from "@/hooks/useAssessmentsManager";

interface Assessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  weight: number | null;
  due_date: string | null;
  is_published: boolean;
  term_id: string | null;
  terms?: { name: string } | null;
  _count?: { grades: number };
}

const ASSESSMENT_TYPES = [
  "exam",
  "test",
  "quiz",
  "assignment",
  "project",
  "practical",
  "midterm",
  "final",
];

const AssessmentsManager = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterTermId, setFilterTermId] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState<Assessment | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    type: "exam",
    max_marks: 100,
    weight: 0,
    due_date: "",
    term_id: "",
  });

  const resetForm = () => {
    setFormData({
      name: "",
      type: "exam",
      max_marks: 100,
      weight: 0,
      due_date: "",
      term_id: "",
    });
  };

  // Use hooks instead of direct Supabase calls
  const { data: terms } = useTermsForManager();
  const { data: assessments, isLoading } = useAssessmentsForManager(
    filterTermId === "all" ? undefined : filterTermId,
    filterType === "all" ? undefined : filterType
  );
  const createMutation = useCreateAssessment(resetForm, () => setCreateDialogOpen(false));
  const updateMutation = useUpdateAssessment(
    resetForm,
    () => setEditDialogOpen(false),
    () => setEditingAssessment(null)
  );
  const deleteMutation = useDeleteAssessment();
  const publishMutation = useBulkPublishAssessments(() => setSelectedIds([]));

  // Filter by search
  const filteredAssessments = assessments?.filter(
    (a: Assessment) => a.name.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const openEditDialog = (assessment: Assessment) => {
    setEditingAssessment(assessment);
    setFormData({
      name: assessment.name,
      type: assessment.type,
      max_marks: assessment.max_marks,
      weight: assessment.weight || 0,
      due_date: assessment.due_date || "",
      term_id: assessment.term_id || "",
    });
    setEditDialogOpen(true);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const unpublishedCount = assessments?.filter((a) => !a.is_published).length || 0;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader
          title="Assessments Manager"
          description="Create and manage assessments across all classes"
        />
        <Button onClick={() => setCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Assessment
        </Button>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Box sx={{ flex: 1, minWidth: 200 }}>
              <Box sx={{ position: 'relative' }}>
                <SearchIcon className="top-1/2 -translate-y-1/2 text-muted-foreground" sx={{ position: 'absolute', left: 12, height: 16, width: 16 }} />
                <Input
                  placeholder="Search assessments..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ pl: 5 }}
                />
              </Box>
            </Box>
            <Select value={filterTermId} onValueChange={setFilterTermId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by term" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {ASSESSMENT_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {type.charAt(0).toUpperCase() + type.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Bulk Actions */}
      {selectedIds.length > 0 && (
        <Card>
          <CardContent sx={{ py: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                {selectedIds.length} assessment(s) selected
              </Box>
              <Button
                size="sm"
                onClick={() => publishMutation.mutate(selectedIds)}
                disabled={publishMutation.isPending}
              >
                <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Publish Selected
              </Button>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Assessments Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20 }} />
            Assessments ({filteredAssessments.length})
          </CardTitle>
          <CardDescription>
            {unpublishedCount} unpublished assessment(s)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]"></TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Term</TableHead>
                <TableHead>Max Marks</TableHead>
                <TableHead>Weight</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAssessments.map((assessment) => (
                <TableRow key={assessment.id}>
                  <TableCell>
                    {!assessment.is_published && (
                      <Checkbox
                        checked={selectedIds.includes(assessment.id)}
                        onCheckedChange={() => toggleSelect(assessment.id)}
                      />
                    )}
                  </TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>{assessment.name}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {assessment.type.charAt(0).toUpperCase() + assessment.type.slice(1)}
                    </Badge>
                  </TableCell>
                  <TableCell>{assessment.terms?.name || "-"}</TableCell>
                  <TableCell>{assessment.max_marks}</TableCell>
                  <TableCell>{assessment.weight ? `${assessment.weight}%` : "-"}</TableCell>
                  <TableCell>
                    {assessment.due_date
                      ? format(new Date(assessment.due_date), "MMM d, yyyy")
                      : "-"}
                  </TableCell>
                  <TableCell>
                    <Badge variant={assessment.is_published ? "default" : "secondary"}>
                      {assessment.is_published ? "Published" : "Draft"}
                    </Badge>
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditDialog(assessment)}
                      >
                        <EditIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(assessment.id)}
                        disabled={deleteMutation.isPending}
                      >
                        <DeleteIcon className="text-destructive" sx={{ height: 16, width: 16 }} />
                      </Button>
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
              {filteredAssessments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-muted-foreground" sx={{ textAlign: 'center', py: 4 }}>
                    No assessments found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Assessment</DialogTitle>
            <DialogDescription>
              Add a new assessment for the school
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Assessment Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Mid-Term Exam 2024"
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSESSMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="term">Term</Label>
                <Select
                  value={formData.term_id}
                  onValueChange={(value) => setFormData({ ...formData, term_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select term" />
                  </SelectTrigger>
                  <SelectContent>
                    {terms?.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="max_marks">Max Marks</Label>
                <Input
                  id="max_marks"
                  type="number"
                  value={formData.max_marks}
                  onChange={(e) => setFormData({ ...formData, max_marks: parseInt(e.target.value) || 0 })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="weight">Weight (%)</Label>
                <Input
                  id="weight"
                  type="number"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: parseInt(e.target.value) || 0 })}
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createMutation.mutate(formData)}
              disabled={createMutation.isPending || !formData.name}
            >
              {createMutation.isPending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Assessment</DialogTitle>
            <DialogDescription>
              Update assessment details
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="edit-name">Assessment Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-type">Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSESSMENT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-term">Term</Label>
                <Select
                  value={formData.term_id}
                  onValueChange={(value) => setFormData({ ...formData, term_id: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select term" />
                  </SelectTrigger>
                  <SelectContent>
                    {terms?.map((term) => (
                      <SelectItem key={term.id} value={term.id}>
                        {term.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-max_marks">Max Marks</Label>
                <Input
                  id="edit-max_marks"
                  type="number"
                  value={formData.max_marks}
                  onChange={(e) => setFormData({ ...formData, max_marks: parseInt(e.target.value) || 0 })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="edit-weight">Weight (%)</Label>
                <Input
                  id="edit-weight"
                  type="number"
                  value={formData.weight}
                  onChange={(e) => setFormData({ ...formData, weight: parseInt(e.target.value) || 0 })}
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="edit-due_date">Due Date</Label>
              <Input
                id="edit-due_date"
                type="date"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => editingAssessment && updateMutation.mutate({ id: editingAssessment.id, data: formData })}
              disabled={updateMutation.isPending || !formData.name}
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default AssessmentsManager;
