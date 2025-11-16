/**
 * Teacher Grade Entry Page
 * Assessment selector and grade entry interface
 * Matches specification: Assessment selector, student list with score input, auto-grade calculation
 */

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useAssessments } from "@/hooks/useGrades";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import {
  Save,
  Edit,
  FileText,
  Calendar,
  GraduationCap,
  ArrowRight,
  CheckCircle,
  Clock,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const GradeEntry = () => {
  const navigate = useNavigate();
  const { profile, user } = useAuth();
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);

  // Get teacher's assessments
  const { data: assessments, isLoading: assessmentsLoading } = useQuery({
    queryKey: ["teacher-assessments", user?.id],
    queryFn: async () => {
      if (!user?.id || !profile?.school_id) return [];

      const { data } = await supabase
        .from("assessments")
        .select(`
          id,
          name,
          assessment_type,
          date,
          total_marks,
          workflow_status,
          class_sections(name),
          courses(name, code),
          terms(name, is_current)
        `)
        .eq("teacher_id", user.id)
        .eq("school_id", profile.school_id)
        .order("date", { ascending: false });

      return data || [];
    },
    enabled: !!user?.id && !!profile?.school_id,
  });

  // Filter assessments by workflow status
  const draftAssessments = assessments?.filter(a => a.workflow_status === "draft") || [];
  const submittedAssessments = assessments?.filter(a => a.workflow_status === "submitted") || [];
  const verifiedAssessments = assessments?.filter(a =>
    a.workflow_status === "hod_verified" || a.workflow_status === "exam_verified"
  ) || [];

  const isLoading = assessmentsLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "draft":
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Draft</Badge>;
      case "submitted":
        return <Badge variant="default"><CheckCircle className="h-3 w-3 mr-1" />Submitted</Badge>;
      case "hod_verified":
        return <Badge variant="default" className="bg-purple-500">HOD Verified</Badge>;
      case "exam_verified":
        return <Badge variant="default" className="bg-orange-500">Exam Verified</Badge>;
      case "released":
        return <Badge variant="default" className="bg-green-500">Released</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grade Entry"
        description="Enter and edit marks for your courses"
      />

      {/* Assessment Selector */}
      <Card>
        <CardHeader>
          <CardTitle>Select Assessment</CardTitle>
          <CardDescription>Choose an assessment to enter grades</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Assessment</label>
              <Select value={selectedAssessmentId || ""} onValueChange={setSelectedAssessmentId}>
                <SelectTrigger className="min-h-[44px]">
                  <SelectValue placeholder="Select an assessment to enter grades" />
                </SelectTrigger>
                <SelectContent>
                  {assessments && assessments.length > 0 ? (
                    assessments.map((assessment: { id: string; title?: string; [key: string]: unknown }) => (
                      <SelectItem key={assessment.id} value={assessment.id}>
                        <div className="flex items-center justify-between w-full">
                          <span>{assessment.name}</span>
                          {getStatusBadge(assessment.workflow_status)}
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>No assessments available</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
            {selectedAssessmentId && (
              <Button
                className="w-full"
                onClick={() => navigate(`/grades/entry/${selectedAssessmentId}`)}
              >
                Enter Grades <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Draft Assessments */}
      {draftAssessments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              Draft Assessments
            </CardTitle>
            <CardDescription>Assessments with grades in progress</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {draftAssessments.map((assessment: { id: string; title?: string; [key: string]: unknown }) => (
                <Card
                  key={assessment.id}
                  className="cursor-pointer hover:bg-accent/50 transition-colors"
                  onClick={() => navigate(`/grades/entry/${assessment.id}`)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{assessment.name}</h3>
                          {getStatusBadge(assessment.workflow_status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {assessment.class_sections?.name} • {assessment.courses?.name}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          <Calendar className="h-3 w-3 inline mr-1" />
                          {format(new Date(assessment.date), "MMM d, yyyy")} •
                          Total Marks: {assessment.total_marks}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/grades/entry/${assessment.id}`);
                        }}
                      >
                        Continue Entry
                        <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Submitted Assessments */}
      {submittedAssessments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5" />
              Submitted for Verification
            </CardTitle>
            <CardDescription>Awaiting HOD verification</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {submittedAssessments.map((assessment: { id: string; title?: string; [key: string]: unknown }) => (
                <Card key={assessment.id} className="opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{assessment.name}</h3>
                          {getStatusBadge(assessment.workflow_status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {assessment.class_sections?.name} • {assessment.courses?.name}
                        </p>
                      </div>
                      <Badge variant="outline">Awaiting Verification</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Verified Assessments */}
      {verifiedAssessments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              Verified Assessments
            </CardTitle>
            <CardDescription>Verified and awaiting release</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {verifiedAssessments.map((assessment: { id: string; title?: string; [key: string]: unknown }) => (
                <Card key={assessment.id} className="opacity-75">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-semibold">{assessment.name}</h3>
                          {getStatusBadge(assessment.workflow_status)}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {assessment.class_sections?.name} • {assessment.courses?.name}
                        </p>
                      </div>
                      <Badge variant="outline">Verified</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {(!assessments || assessments.length === 0) && (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground mb-4">No assessments available</p>
            <p className="text-sm text-muted-foreground">
              Create an assessment first to begin entering grades
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => navigate("/assessments?action=create")}
            >
              Create Assessment
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default GradeEntry;
