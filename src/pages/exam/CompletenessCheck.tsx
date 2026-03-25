/**
 * Completeness Verification - Exam Officer
 * Track grade entry status across all assessments, classes, and subjects
 * 
 * Features:
 * - Heatmap view of Subject × Class × Assessment completion
 * - Filter by term, class, subject
 * - Drill-down to see missing grades
 * - Mark assessments as verified
 */

import { useState, useMemo } from "react";
import Box from "@mui/material/Box";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchTermsForCompleteness,
  fetchClassesForCompleteness,
  fetchSubjectsForCompleteness,
  fetchGradeCompletenessData,
  fetchMissingGrades,
  type AssessmentCompletion,
  type MissingGrade,
} from "@/lib/api/exams";

const CompletenessCheck = () => {
  const { profile } = useAuth();
  const [selectedTermId, setSelectedTermId] = useState<string>("current");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [missingGradesOpen, setMissingGradesOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentCompletion | null>(null);
  const [missingGrades, setMissingGrades] = useState<MissingGrade[]>([]);

  // Fetch terms
  const { data: terms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: () => fetchTermsForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  const currentTermId = terms?.find((t) => t.is_current)?.id || terms?.[0]?.id;

  // Fetch classes
  const { data: classes } = useQuery({
    queryKey: ["classes", profile?.tenant_id],
    queryFn: () => fetchClassesForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Fetch subjects
  const { data: subjects } = useQuery({
    queryKey: ["subjects", profile?.tenant_id],
    queryFn: () => fetchSubjectsForCompleteness(profile?.tenant_id || ""),
    enabled: !!profile?.tenant_id,
  });

  // Fetch completeness data
  const { data: completionData, isLoading } = useQuery({
    queryKey: ["completeness-data", profile?.tenant_id, selectedTermId, currentTermId],
    queryFn: () => {
      const termId = selectedTermId === "current" ? currentTermId : selectedTermId;
      if (!termId) return [];
      return fetchGradeCompletenessData(profile?.tenant_id || "", termId);
    },
    enabled: !!profile?.tenant_id && (!!currentTermId || selectedTermId !== "current"),
  });

  // Filter completion data
  const filteredData = useMemo(() => {
    if (!completionData) return [];

    return completionData.filter((item) => {
      if (selectedClassId !== "all" && item.class_section_id !== selectedClassId) return false;
      if (selectedSubjectId !== "all" && item.subject_id !== selectedSubjectId) return false;
      return true;
    });
  }, [completionData, selectedClassId, selectedSubjectId]);

  // Summary statistics
  const stats = useMemo(() => {
    if (!filteredData || filteredData.length === 0) {
      return { total: 0, complete: 0, incomplete: 0, avgRate: 0 };
    }

    const complete = filteredData.filter((d) => d.is_complete).length;
    const avgRate = filteredData.reduce((sum, d) => sum + d.completion_rate, 0) / filteredData.length;

    return {
      total: filteredData.length,
      complete,
      incomplete: filteredData.length - complete,
      avgRate: Math.round(avgRate),
    };
  }, [filteredData]);

  // View missing grades for an assessment
  const handleViewMissing = async (item: AssessmentCompletion) => {
    setSelectedAssessment(item);

    const missing = await fetchMissingGrades(
      profile?.tenant_id || "",
      item.assessment_id,
      item.subject_id,
      item.class_section_id
    );

    setMissingGrades(missing);
    setMissingGradesOpen(true);
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Completeness Verification"
        description="Track grade entry status and identify missing grades"
      />

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <Select value={selectedTermId} onValueChange={setSelectedTermId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select term" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="current">Current Term</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedClassId} onValueChange={setSelectedClassId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedSubjectId} onValueChange={setSelectedSubjectId}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by subject" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Subjects</SelectItem>
                {subjects?.map((sub) => (
                  <SelectItem key={sub.id} value={sub.id}>
                    {sub.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Total Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon className="text-muted-foreground" sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.total}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Complete</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon className="text-green-600" sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.complete}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Incomplete</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <WarningIcon className="text-orange-600" sx={{ height: 20, width: 20 }} />
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{stats.incomplete}</Box>
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle className="text-sm text-muted-foreground" sx={{ fontWeight: 500 }}>Average Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.avgRate}%</Box>
              <Progress value={stats.avgRate} sx={{ height: 8 }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Completeness Table */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20 }} />
            Grade Entry Status
          </CardTitle>
          <CardDescription>
            Assessment × Class × Subject completion tracking
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredData.length === 0 ? (
            <Alert>
              <WarningIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                No grade data found for the selected filters. Make sure assessments have been created and grades entered.
              </AlertDescription>
            </Alert>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <Box>
                        <Box component="p" sx={{ fontWeight: 500 }}>{item.assessment_name}</Box>
                        <Badge variant="outline" className="text-xs" sx={{ mt: 0.5 }}>
                          {item.assessment_type}
                        </Badge>
                      </Box>
                    </TableCell>
                    <TableCell>{item.class_name}</TableCell>
                    <TableCell>{item.subject_name}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 150 }}>
                        <Progress value={item.completion_rate} sx={{ height: 8, flex: 1 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', width: 80 }}>
                          {item.graded_students}/{item.total_students} ({item.completion_rate}%)
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>
                      {item.is_complete ? (
                        <Badge variant="default" className="bg-green-600">
                          <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          Complete
                        </Badge>
                      ) : item.completion_rate >= 50 ? (
                        <Badge variant="secondary">
                          <WarningIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          Partial
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                          Missing
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      {!item.is_complete && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewMissing(item)}
                        >
                          <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          View Missing
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Missing Grades Dialog */}
      <Dialog open={missingGradesOpen} onOpenChange={setMissingGradesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Missing Grades</DialogTitle>
            <DialogDescription>
              {selectedAssessment?.assessment_name} - {selectedAssessment?.class_name} - {selectedAssessment?.subject_name}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
            {missingGrades.length === 0 ? (
              <Box component="p" sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                All grades have been entered
              </Box>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Admission #</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {missingGrades.map((student) => (
                    <TableRow key={student.student_id}>
                      <TableCell>{student.student_name}</TableCell>
                      <TableCell>{student.admission_number}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default CompletenessCheck;
