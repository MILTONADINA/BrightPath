/**
 * Teacher Grade Entry Page
 * Assessment selector and grade entry interface
 * Matches specification: Assessment selector, student list with score input, auto-grade calculation
 * 
 * Data Model:
 * - assessments: Simple assessment definitions (name, type, max_marks, term)
 * - grades: Student scores linked to class_id, subject_id, assessment_id
 * - Teacher's classes/subjects come from timetable_entries
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import EditIcon from "@mui/icons-material/Edit";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TeacherClass {
  class_id: string;
  class_name: string;
  subject_id: string;
  subject_name: string;
  subject_code: string;
}

const GradeEntry = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [selectedClassSubject, setSelectedClassSubject] = useState<string>("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);

  // Get teacher's classes and subjects from timetable
  const { data: timetableData, isLoading: timetableLoading } = useTeacherTimetable(user?.id || "");

  // Derive unique class-subject combinations from timetable
  const teacherClasses = useMemo(() => {
    if (!timetableData) return [];

    const uniqueClasses = new Map<string, TeacherClass>();

    timetableData.forEach((entry: {
      class_id?: string;
      classes?: { id: string; name: string } | null;
      subject_id?: string;
      subjects?: { id: string; name: string; code: string } | null;
    }) => {
      const classId = entry.class_id || entry.classes?.id;
      const subjectId = entry.subject_id || entry.subjects?.id;

      if (classId && subjectId) {
        const key = `${classId}-${subjectId}`;
        if (!uniqueClasses.has(key)) {
          uniqueClasses.set(key, {
            class_id: classId,
            class_name: entry.classes?.name || "Unknown Class",
            subject_id: subjectId,
            subject_name: entry.subjects?.name || "Unknown Subject",
            subject_code: entry.subjects?.code || "",
          });
        }
      }
    });

    return Array.from(uniqueClasses.values());
  }, [timetableData]);

  // Parse selected class-subject
  const selectedClass = useMemo(() => {
    if (!selectedClassSubject) return null;
    const [classId, subjectId] = selectedClassSubject.split("-");
    return teacherClasses.find(c => c.class_id === classId && c.subject_id === subjectId) || null;
  }, [selectedClassSubject, teacherClasses]);

  // Get assessments for the current term
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["term-assessments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Get current term
      const { data: currentTerm } = await supabase
        .from("terms")
        .select("id, name")
        .eq("tenant_id", profile.tenant_id)
        .eq("is_current", true)
        .maybeSingle();

      if (!currentTerm) return [];

      // Get assessments for this term
      const { data, error } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          type,
          max_marks,
          due_date,
          is_published,
          terms(id, name)
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("term_id", currentTerm.id)
        .order("due_date", { ascending: false, nullsFirst: false })
        .order("name");

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id,
  });

  // Get grade entry status for selected class-subject
  const { data: gradeStatus } = useQuery({
    queryKey: ["grade-status", selectedClass?.class_id, selectedClass?.subject_id, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedClass || !profile?.tenant_id) return null;

      // Count grades already entered for each assessment
      const { data: grades, error } = await supabase
        .from("grades")
        .select("assessment_id, id")
        .eq("tenant_id", profile.tenant_id)
        .eq("class_section_id", selectedClass.class_id)
        .eq("subject_id", selectedClass.subject_id);

      if (error) throw error;

      // Group by assessment
      const countByAssessment = new Map<string, number>();
      (grades || []).forEach((grade: { assessment_id: string }) => {
        const count = countByAssessment.get(grade.assessment_id) || 0;
        countByAssessment.set(grade.assessment_id, count + 1);
      });

      return countByAssessment;
    },
    enabled: !!selectedClass && !!profile?.tenant_id,
  });

  // Get student count for selected class
  const { data: studentCount } = useQuery({
    queryKey: ["class-student-count", selectedClass?.class_id, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedClass || !profile?.tenant_id) return 0;

      const { count, error } = await supabase
        .from("student_enrollments")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("class_section_id", selectedClass.class_id)
        .eq("status", "active");

      if (error) throw error;
      return count || 0;
    },
    enabled: !!selectedClass && !!profile?.tenant_id,
  });

  const isLoading = timetableLoading || assessmentsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  if (teacherClasses.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Grade Entry"
          description="Enter and edit marks for your classes"
        />
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            No classes assigned. Your schedule will appear here once it's configured by the administrator.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const getStatusBadge = (assessmentId: string) => {
    const gradeCount = gradeStatus?.get(assessmentId) || 0;
    const total = studentCount || 0;

    if (gradeCount === 0) {
      return <Badge variant="secondary"><AccessTimeIcon className="h-3 w-3 mr-1" />Not Started</Badge>;
    } else if (gradeCount >= total && total > 0) {
      return <Badge variant="default" className="bg-green-500"><CheckCircleIcon className="h-3 w-3 mr-1" />Complete</Badge>;
    } else {
      return <Badge variant="default"><EditIcon className="h-3 w-3 mr-1" />{gradeCount}/{total} Entered</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grade Entry"
        description="Enter and edit marks for your classes"
      />

      {/* Class/Subject Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MenuBookIcon className="h-5 w-5" />
            Select Class &amp; Subject
          </CardTitle>
          <CardDescription>Choose the class and subject to enter grades</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Class - Subject</label>
              <Select
                value={selectedClassSubject}
                onValueChange={(value) => {
                  setSelectedClassSubject(value);
                  setSelectedAssessmentId(null);
                }}
              >
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue placeholder="Select a class and subject" />
                </SelectTrigger>
                <SelectContent>
                  {teacherClasses.map((classItem) => (
                    <SelectItem
                      key={`${classItem.class_id}-${classItem.subject_id}`}
                      value={`${classItem.class_id}-${classItem.subject_id}`}
                    >
                      <div className="flex items-center gap-2">
                        <PeopleIcon className="h-4 w-4" />
                        {classItem.class_name} - {classItem.subject_code} {classItem.subject_name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedClass && (
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <div className="flex-1">
                  <p className="font-medium">{selectedClass.class_name}</p>
                  <p className="text-sm text-muted-foreground">{selectedClass.subject_name}</p>
                </div>
                <Badge variant="outline">
                  <PeopleIcon className="h-3 w-3 mr-1" />
                  {studentCount || 0} students
                </Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Assessment Selection */}
      {selectedClass && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DescriptionIcon className="h-5 w-5" />
              Select Assessment
            </CardTitle>
            <CardDescription>Choose an assessment to enter grades for {selectedClass.class_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {!assessments || assessments.length === 0 ? (
              <Alert>
                <ErrorIcon className="h-4 w-4" />
                <AlertDescription>
                  No assessments found for the current term. Contact your administrator to create assessments.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Assessment</label>
                  <Select value={selectedAssessmentId || ""} onValueChange={setSelectedAssessmentId}>
                    <SelectTrigger className="min-h-[44px]">
                      <SelectValue placeholder="Select an assessment" />
                    </SelectTrigger>
                    <SelectContent>
                      {assessments.map((assessment) => (
                        <SelectItem key={assessment.id} value={assessment.id}>
                          <div className="flex items-center justify-between w-full gap-4">
                            <span>{assessment.name}</span>
                            <span className="text-muted-foreground text-sm">({assessment.type})</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedAssessmentId && (
                  <Button
                    className="w-full"
                    onClick={() => navigate(
                      `/teacher/grade-entry/${selectedAssessmentId}?class=${selectedClass.class_id}&subject=${selectedClass.subject_id}`
                    )}
                  >
                    Enter Grades <ArrowForwardIcon className="ml-2 h-4 w-4" />
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Status Overview */}
      {selectedClass && assessments && assessments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SchoolIcon className="h-5 w-5" />
              Grade Entry Status
            </CardTitle>
            <CardDescription>Overview of grade entry progress for {selectedClass.class_name}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {assessments.map((assessment) => (
                <div
                  key={assessment.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 cursor-pointer transition-colors"
                  onClick={() => navigate(
                    `/teacher/grade-entry/${assessment.id}?class=${selectedClass.class_id}&subject=${selectedClass.subject_id}`
                  )}
                >
                  <div>
                    <p className="font-medium">{assessment.name}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Badge variant="outline" className="text-xs">{assessment.type}</Badge>
                      <span>Max: {assessment.max_marks}</span>
                      {assessment.due_date && (
                        <span className="flex items-center gap-1">
                          <CalendarTodayIcon className="h-3 w-3" />
                          {format(new Date(assessment.due_date), "MMM d, yyyy")}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(assessment.id)}
                    <ArrowForwardIcon className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GradeEntry;
