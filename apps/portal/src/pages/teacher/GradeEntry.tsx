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
import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherTimetable } from "@/hooks/useTimetable";
import { teacherPortalService } from "@/lib/api/teacher-portal";
import { GradeEntryStatusCard } from "./GradeEntryStatusCard";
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
  const { data: timetableData, isLoading: timetableLoading, error: timetableError, refetch: refetchTimetable } = useTeacherTimetable(user?.id || "");

  // Derive unique class-subject combinations from timetable
  const teacherClasses = useMemo(() => {
    if (!timetableData) return [];

    const uniqueClasses = new Map<string, TeacherClass>();

    timetableData.forEach((entry) => {
      // Timetable endpoints return Prisma's `class_sections` relation; using
      // the legacy `classes` fiction discarded every valid scheduled class.
      const classId = entry.class_section_id;
      const subjectId = entry.subject_id || entry.subjects?.id;

      if (classId && subjectId) {
        const key = `${classId}:${subjectId}`;
        if (!uniqueClasses.has(key)) {
          uniqueClasses.set(key, {
            class_id: classId,
            class_name: entry.class_sections?.name || "Unknown Class",
            subject_id: subjectId,
            subject_name: entry.subjects?.name || "Unknown Subject",
            subject_code: entry.subjects?.code || "",
          });
        }
      }
    });

    return Array.from(uniqueClasses.values());
  }, [timetableData]);

  // Compare the encoded tuple intact: splitting on "-" corrupts UUIDs.
  const selectedClass = useMemo(() => {
    if (!selectedClassSubject) return null;
    return teacherClasses.find(c => `${c.class_id}:${c.subject_id}` === selectedClassSubject) || null;
  }, [selectedClassSubject, teacherClasses]);

  // Get assessments for the current term
  const { data: assessments, isLoading: assessmentsLoading, error: assessmentsError, refetch: refetchAssessments } = useQuery({
    queryKey: ["term-assessments", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const currentTerm = await teacherPortalService.getCurrentTerm(profile.tenant_id);
      if (!currentTerm) return [];
      return teacherPortalService.getTermAssessments(profile.tenant_id, currentTerm.id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Get grade entry status for selected class-subject
  const { data: gradeStatus, error: statusError, refetch: refetchStatus } = useQuery({
    queryKey: ["grade-status", selectedClass?.class_id, selectedClass?.subject_id, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedClass || !profile?.tenant_id) return null;
      return teacherPortalService.getGradeCountsByAssessment(
        profile.tenant_id,
        selectedClass.class_id,
        selectedClass.subject_id
      );
    },
    enabled: !!selectedClass && !!profile?.tenant_id,
  });

  // Get student count for selected class
  const { data: studentCount, error: countError, refetch: refetchCount } = useQuery({
    queryKey: ["class-student-count", selectedClass?.class_id, profile?.tenant_id],
    queryFn: async () => {
      if (!selectedClass || !profile?.tenant_id) return 0;
      return teacherPortalService.getClassStudentCount(profile.tenant_id, selectedClass.class_id);
    },
    enabled: !!selectedClass && !!profile?.tenant_id,
  });

  const isLoading = timetableLoading || assessmentsLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const readError = timetableError || assessmentsError || statusError || countError;
  // INV-TRUTH-001: failed timetable/status/count reads cannot become no classes or zero students.
  if (readError) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader title="Grade Entry" description="Enter and edit marks for your classes" />
        <ErrorState error={readError} retry={() => { void refetchTimetable(); void refetchAssessments(); if (selectedClass) { void refetchStatus(); void refetchCount(); } }} />
      </Box>
    );
  }

  if (teacherClasses.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="Grade Entry"
          description="Enter and edit marks for your classes"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No classes assigned. Your schedule will appear here once it's configured by the administrator.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Grade Entry"
        description="Enter and edit marks for your classes"
      />

      {/* Class/Subject Selector */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 20, width: 20 }} />
            Select Class &amp; Subject
          </CardTitle>
          <CardDescription>Choose the class and subject to enter grades</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class - Subject</Box>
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
                      key={`${classItem.class_id}:${classItem.subject_id}`}
                      value={`${classItem.class_id}:${classItem.subject_id}`}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PeopleIcon sx={{ height: 16, width: 16 }} />
                        {classItem.class_name} - {classItem.subject_code} {classItem.subject_name}
                      </Box>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            {selectedClass && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Box component="p" sx={{ fontWeight: 500 }}>{selectedClass.class_name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{selectedClass.subject_name}</Box>
                </Box>
                <Badge variant="outline">
                  <PeopleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                  {studentCount || 0} students
                </Badge>
              </Box>
            )}
          </Box>
        </CardContent>
      </Card>

      {/* Assessment Selection */}
      {selectedClass && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 20, width: 20 }} />
              Select Assessment
            </CardTitle>
            <CardDescription>Choose an assessment to enter grades for {selectedClass.class_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {!assessments || assessments.length === 0 ? (
              <Alert>
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  No assessments found for the current term. Contact your administrator to create assessments.
                </AlertDescription>
              </Alert>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Assessment</Box>
                  <Select value={selectedAssessmentId || ""} onValueChange={setSelectedAssessmentId}>
                    <SelectTrigger className="min-h-[44px]">
                      <SelectValue placeholder="Select an assessment" />
                    </SelectTrigger>
                    <SelectContent>
                      {assessments.map((assessment) => (
                        <SelectItem key={assessment.id} value={assessment.id}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 2 }}>
                            <span>{assessment.name}</span>
                            <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>({assessment.type})</Box>
                          </Box>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                {selectedAssessmentId && (
                  <Button
                    sx={{ width: '100%' }}
                    onClick={() => { void navigate(
                      `/teacher/grade-entry/${selectedAssessmentId}?class=${selectedClass.class_id}&subject=${selectedClass.subject_id}`
                    ); }}
                  >
                    Enter Grades <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                  </Button>
                )}
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Status Overview */}
      {selectedClass && assessments && assessments.length > 0 && (
        <GradeEntryStatusCard
          assessments={assessments}
          gradeStatus={gradeStatus}
          studentCount={studentCount || 0}
          classId={selectedClass.class_id}
          subjectId={selectedClass.subject_id}
          onNavigate={(e) => { void navigate(e); }}
        />
      )}
    </Box>
  );
};

export default GradeEntry;
