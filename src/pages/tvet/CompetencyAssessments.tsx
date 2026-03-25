/**
 * Competency Assessments
 * Record and manage student competency assessments
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import CircularProgress from "@mui/material/CircularProgress";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCompetencyAssessments,
  useCompetencyUnits,
  useCreateCompetencyAssessment,
} from "@/hooks/useTvet";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

const resultOptions = [
  { value: "competent", label: "Competent (C)" },
  { value: "not_yet_competent", label: "Not Yet Competent (NYC)" },
];

export default function CompetencyAssessments() {
  const { t } = useTranslation('pages');
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    student_id: "",
    competency_unit_id: "",
    theory_result: "",
    practical_result: "",
    remarks: "",
  });

  const { data: assessments, isLoading, error: assessmentsError } = useCompetencyAssessments();
  const { data: units, error: unitsError } = useCompetencyUnits();
  const createMutation = useCreateCompetencyAssessment();

  const filteredAssessments = assessments?.filter(
    (assessment) =>
      assessment.students?.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      assessment.students?.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      assessment.competency_units?.title?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreate = () => {
    if (!formData.student_id || !formData.competency_unit_id) {
      return;
    }

    createMutation.mutate({
      student_id: formData.student_id,
      competency_unit_id: formData.competency_unit_id,
      theory_result: formData.theory_result as "competent" | "not_yet_competent" | "pending",
      practical_result: formData.practical_result as "competent" | "not_yet_competent" | "pending",
      remarks: formData.remarks,
    });

    setIsCreateDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({
      student_id: "",
      competency_unit_id: "",
      theory_result: "",
      practical_result: "",
      remarks: "",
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
  if (error || unitsError) {
    return (
      <ErrorState
        error={error || unitsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Competency Assessments"
        description="Record and track student competency assessments"
      />

      {/* Actions Bar */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ position: 'relative', flex: 1, maxWidth: '24rem' }}>
          <SearchIcon className="top-1/2 -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
          <Input
            placeholder="Search by student or unit..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ pl: 4.5 }}
          />
        </Box>
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Record Assessment
        </Button>
      </Box>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{assessments?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Competent</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {assessments?.filter((a) => a.overall_result === "competent").length || 0}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>Not Yet Competent</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {assessments?.filter((a) => a.overall_result === "not_yet_competent").length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Assessments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Records</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredAssessments && filteredAssessments.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Competency Unit</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Theory</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Practical</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Overall</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAssessments.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {assessment.students?.first_name} {assessment.students?.last_name}
                    </TableCell>
                    <TableCell>{assessment.competency_units?.title || "Unknown"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {assessment.theory_result === "competent" ? (
                        <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', mx: 'auto' }} />
                      ) : (
                        <CancelIcon sx={{ height: 20, width: 20, color: 'warning.main', mx: 'auto' }} />
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {assessment.practical_result === "competent" ? (
                        <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', mx: 'auto' }} />
                      ) : (
                        <CancelIcon sx={{ height: 20, width: 20, color: 'warning.main', mx: 'auto' }} />
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge
                        variant={
                          assessment.overall_result === "competent" ? "default" : "secondary"
                        }
                      >
                        {assessment.overall_result === "competent" ? "C" : "NYC"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {assessment.assessment_date
                        ? format(new Date(assessment.assessment_date), "MMM d, yyyy")
                        : "N/A"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={SearchIcon}
              title="No assessments recorded yet"
              description="Record your first competency assessment to get started."
              actionLabel="Record Assessment"
              onAction={() => setIsCreateDialogOpen(true)}
            />
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>Record Competency Assessment</DialogTitle>
            <DialogDescription>
              Assess student competency for a specific unit
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="student">Student *</Label>
              <Input
                id="student"
                placeholder="Enter student ID"
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="unit">Competency Unit *</Label>
              <Select
                value={formData.competency_unit_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, competency_unit_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select unit" />
                </SelectTrigger>
                <SelectContent>
                  {units?.map((unit) => (
                    <SelectItem key={unit.id} value={unit.id}>
                      {unit.code} - {unit.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="theory">Theory Result</Label>
                <Select
                  value={formData.theory_result}
                  onValueChange={(value) =>
                    setFormData({ ...formData, theory_result: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select result" />
                  </SelectTrigger>
                  <SelectContent>
                    {resultOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="practical">Practical Result</Label>
                <Select
                  value={formData.practical_result}
                  onValueChange={(value) =>
                    setFormData({ ...formData, practical_result: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select result" />
                  </SelectTrigger>
                  <SelectContent>
                    {resultOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea
                id="remarks"
                placeholder="Assessment feedback and notes..."
                value={formData.remarks}
                onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save Assessment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
