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
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AssessmentCompletion {
  assessment_id: string;
  assessment_name: string;
  assessment_type: string;
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  total_students: number;
  graded_students: number;
  completion_rate: number;
  is_complete: boolean;
}

interface MissingGrade {
  student_id: string;
  student_name: string;
  admission_number: string;
}

const CompletenessCheck = () => {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [selectedTermId, setSelectedTermId] = useState<string>("current");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");
  const [missingGradesOpen, setMissingGradesOpen] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<AssessmentCompletion | null>(null);
  const [missingGrades, setMissingGrades] = useState<MissingGrade[]>([]);

  // Fetch terms
  const { data: terms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("terms")
        .select("id, name, is_current")
        .eq("tenant_id", profile.tenant_id)
        .order("number", { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  const currentTermId = terms?.find((t) => t.is_current)?.id || terms?.[0]?.id;

  // Fetch classes
  const { data: classes } = useQuery({
    queryKey: ["classes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("classes")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .order("name");
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch subjects
  const { data: subjects } = useQuery({
    queryKey: ["subjects", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const { data, error } = await supabase
        .from("subjects")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .order("name");
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch assessments with grade counts - computed on client side
  const { data: completionData, isLoading } = useQuery({
    queryKey: ["completeness-data", profile?.tenant_id, selectedTermId, currentTermId],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const termId = selectedTermId === "current" ? currentTermId : selectedTermId;
      if (!termId) return [];

      // Get assessments for the term
      const { data: assessments, error: assessmentsError } = await supabase
        .from("assessments")
        .select("id, name, type")
        .eq("tenant_id", profile.tenant_id)
        .eq("term_id", termId);

      if (assessmentsError) throw assessmentsError;
      if (!assessments || assessments.length === 0) return [];

      // Get all grades for these assessments
      const { data: grades, error: gradesError } = await supabase
        .from("grades")
        .select(`
          id,
          student_id,
          subject_id,
          assessment_id,
          class_id,
          students(id, admission_number, profiles(full_name)),
          subjects(id, name),
          classes(id, name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .in("assessment_id", assessments.map((a) => a.id));

      if (gradesError) throw gradesError;

      // Get enrollments to know expected student counts per class
      const { data: enrollments, error: enrollmentsError } = await supabase
        .from("enrollments")
        .select("id, student_id, class_id, classes(id, name, grade_levels(id, name))")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active");

      if (enrollmentsError) throw enrollmentsError;

      // Build completion data
      const completionMap = new Map<string, AssessmentCompletion>();

      // For each assessment, class, and subject combination
      for (const assessment of assessments) {
        // Group grades by class and subject
        const assessmentGrades = grades?.filter((g) => g.assessment_id === assessment.id) || [];

        // Get unique class-subject combinations from grades
        const classSubjectCombos = new Map<string, { classId: string; className: string; subjectId: string; subjectName: string; gradedStudents: Set<string> }>();

        for (const grade of assessmentGrades) {
          const key = `${grade.class_id}-${grade.subject_id}`;
          if (!classSubjectCombos.has(key)) {
            classSubjectCombos.set(key, {
              classId: grade.class_id || "",
              className: grade.classes?.name || "Unknown",
              subjectId: grade.subject_id || "",
              subjectName: grade.subjects?.name || "Unknown",
              gradedStudents: new Set(),
            });
          }
          classSubjectCombos.get(key)?.gradedStudents.add(grade.student_id);
        }

        // For each combination, calculate completion
        for (const [key, combo] of classSubjectCombos) {
          // Count students in this class
          const classEnrollments = enrollments?.filter(
            (e) => e.class_sections?.class_id === combo.classId
          ) || [];

          const totalStudents = classEnrollments.length || 1;
          const gradedStudents = combo.gradedStudents.size;
          const completionRate = Math.round((gradedStudents / totalStudents) * 100);

          completionMap.set(`${assessment.id}-${key}`, {
            assessment_id: assessment.id,
            assessment_name: assessment.name,
            assessment_type: assessment.type,
            class_id: combo.classId,
            class_name: combo.className,
            subject_id: combo.subjectId,
            subject_name: combo.subjectName,
            total_students: totalStudents,
            graded_students: gradedStudents,
            completion_rate: completionRate,
            is_complete: gradedStudents >= totalStudents,
          });
        }
      }

      return Array.from(completionMap.values());
    },
    enabled: !!profile?.tenant_id && (!!currentTermId || selectedTermId !== "current"),
  });

  // Filter completion data
  const filteredData = useMemo(() => {
    if (!completionData) return [];

    return completionData.filter((item) => {
      if (selectedClassId !== "all" && item.class_id !== selectedClassId) return false;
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

    // Fetch students missing grades
    const { data: enrollments } = await supabase
      .from("enrollments")
      .select(`
        student_id,
        students(id, admission_number, profiles(full_name))
      `)
      .eq("tenant_id", profile?.tenant_id)
      .eq("status", "active");

    const { data: grades } = await supabase
      .from("grades")
      .select("student_id")
      .eq("assessment_id", item.assessment_id)
      .eq("subject_id", item.subject_id)
      .eq("class_section_id", item.class_id);

    const gradedStudentIds = new Set(grades?.map((g) => g.student_id) || []);

    const missing = enrollments
      ?.filter((e) => !gradedStudentIds.has(e.student_id))
      .map((e) => ({
        student_id: e.student_id,
        student_name: e.students?.profiles?.full_name || "Unknown",
        admission_number: e.students?.admission_number || "",
      })) || [];

    setMissingGrades(missing);
    setMissingGradesOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Completeness Verification"
        description="Track grade entry status and identify missing grades"
      />

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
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
          </div>
        </CardContent>
      </Card>

      {/* Summary Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Combinations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5 text-muted-foreground" />
              <span className="text-2xl font-bold">{stats.total}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Complete</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <CheckCircleIcon className="h-5 w-5 text-green-600" />
              <span className="text-2xl font-bold text-green-600">{stats.complete}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Incomplete</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <WarningIcon className="h-5 w-5 text-orange-600" />
              <span className="text-2xl font-bold text-orange-600">{stats.incomplete}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average Completion</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <span className="text-2xl font-bold">{stats.avgRate}%</span>
              <Progress value={stats.avgRate} className="h-2" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Completeness Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PeopleIcon className="h-5 w-5" />
            Grade Entry Status
          </CardTitle>
          <CardDescription>
            Assessment × Class × Subject completion tracking
          </CardDescription>
        </CardHeader>
        <CardContent>
          {filteredData.length === 0 ? (
            <Alert>
              <WarningIcon className="h-4 w-4" />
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
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredData.map((item, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{item.assessment_name}</p>
                        <Badge variant="outline" className="text-xs mt-1">
                          {item.assessment_type}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>{item.class_name}</TableCell>
                    <TableCell>{item.subject_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 min-w-[150px]">
                        <Progress value={item.completion_rate} className="h-2 flex-1" />
                        <span className="text-sm text-muted-foreground w-20">
                          {item.graded_students}/{item.total_students} ({item.completion_rate}%)
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {item.is_complete ? (
                        <Badge variant="default" className="bg-green-600">
                          <CheckCircleIcon className="h-3 w-3 mr-1" />
                          Complete
                        </Badge>
                      ) : item.completion_rate >= 50 ? (
                        <Badge variant="secondary">
                          <WarningIcon className="h-3 w-3 mr-1" />
                          Partial
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          <CancelIcon className="h-3 w-3 mr-1" />
                          Missing
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!item.is_complete && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewMissing(item)}
                        >
                          <VisibilityIcon className="mr-2 h-4 w-4" />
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
          <div className="max-h-[300px] overflow-y-auto">
            {missingGrades.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">
                All grades have been entered
              </p>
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
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CompletenessCheck;
