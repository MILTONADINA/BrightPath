/**
 * Parent View Grades Flow
 * Matches specification: Term selector, subject list with assessments, scores/grades/remarks,
 * overall report card PDF generation, release status checking
 */

import { useState, useEffect } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useChildrenForParent } from "@/hooks/useStudents";
import { usePerformanceTrends } from "@/hooks/useAdvancedAnalytics";
import { TrendChart } from "@/components/analytics/TrendChart";
import { studentPortalService } from "@/lib/api/student-portal";
import { formatCurrency } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/lib/api/supabase";
import { useSendReportCardEmail } from "@/hooks/useNotifications";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Box from "@mui/material/Box";

interface GradeWithDetails {
  id: string;
  marks_obtained: number;
  grade: string;
  remarks: string | null;
  assessments: {
    id: string;
    name: string;
    type: string;
    max_marks: number;
    due_date: string | null;
    is_published: boolean;
  } | null;
  subjects: {
    name: string;
    code: string;
  } | null;
}

interface SubjectPerformance {
  subjectName: string;
  subjectCode: string;
  average: number;
  grade: string;
  assessments: GradeWithDetails[];
}

export default function ParentGrades() {
  const { profile, user } = useAuth();
  const { data: children, isLoading: childrenLoading } = useChildrenForParent(
    profile?.id || ""
  );
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>(
    undefined
  );
  const [selectedTermId, setSelectedTermId] = useState<string | undefined>(
    undefined
  );
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [emailAddress, setEmailAddress] = useState("");
  const sendReportCardEmail = useSendReportCardEmail();

  // Auto-select first child
  useEffect(() => {
    if (children && children.length > 0 && !selectedChildId) {
      setSelectedChildId(children[0].id);
    }
  }, [children, selectedChildId]);

  // Get terms
  const { data: terms, isLoading: termsLoading } = useQuery({
    queryKey: ["terms", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return studentPortalService.getTerms(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  // Auto-select current term
  useEffect(() => {
    if (terms && terms.length > 0 && !selectedTermId) {
      const currentTerm = terms.find((t) => t.is_current);
      setSelectedTermId(currentTerm?.id || terms[0].id);
    }
  }, [terms, selectedTermId]);

  // Get performance trends across terms
  const { data: performanceTrends, isLoading: trendsLoading } =
    usePerformanceTrends(
      selectedChildId,
      undefined // All terms for trends
    );

  // Get grades for selected child and term
  const { data: grades, isLoading: gradesLoading } = useQuery({
    queryKey: ["parent-grades", selectedChildId, selectedTermId],
    queryFn: async () => {
      if (!selectedChildId || !selectedTermId) return [];
      return studentPortalService.getStudentGrades(selectedChildId, selectedTermId);
    },
    enabled: !!selectedChildId && !!selectedTermId,
  });

  // Group grades by subject
  const subjectPerformance: SubjectPerformance[] =
    grades?.reduce((acc, grade) => {
      const subjectName = grade.subjects?.name || "Unknown Subject";
      const subjectCode = grade.subjects?.code || "UNK";

      let subject = acc.find((s) => s.subjectName === subjectName);
      if (!subject) {
        subject = {
          subjectName,
          subjectCode,
          average: 0,
          grade: "",
          assessments: [],
        };
        acc.push(subject);
      }

      subject.assessments.push(grade);
      return acc;
    }, [] as SubjectPerformance[]) || [];

  // Calculate averages for each subject
  subjectPerformance.forEach((subject) => {
    if (subject.assessments.length > 0) {
      const totalScore = subject.assessments.reduce(
        (sum, g) => sum + Number(g.marks_obtained || 0),
        0
      );
      const totalPossible = subject.assessments.reduce(
        (sum, g) => sum + Number(g.assessments?.max_marks || 100),
        0
      );
      const percentage =
        totalPossible > 0 ? (totalScore / totalPossible) * 100 : 0;
      subject.average = Math.round(percentage * 10) / 10;

      // Calculate letter grade
      if (percentage >= 90) subject.grade = "A";
      else if (percentage >= 80) subject.grade = "A-";
      else if (percentage >= 75) subject.grade = "B+";
      else if (percentage >= 70) subject.grade = "B";
      else if (percentage >= 65) subject.grade = "B-";
      else if (percentage >= 60) subject.grade = "C+";
      else if (percentage >= 55) subject.grade = "C";
      else if (percentage >= 50) subject.grade = "C-";
      else if (percentage >= 45) subject.grade = "D+";
      else if (percentage >= 40) subject.grade = "D";
      else if (percentage >= 35) subject.grade = "D-";
      else subject.grade = "E";
    }
  });

  // Calculate overall average
  const overallAverage =
    subjectPerformance.length > 0
      ? subjectPerformance.reduce((sum, s) => sum + s.average, 0) /
      subjectPerformance.length
      : 0;

  const overallGrade =
    overallAverage >= 90
      ? "A"
      : overallAverage >= 80
        ? "A-"
        : overallAverage >= 75
          ? "B+"
          : overallAverage >= 70
            ? "B"
            : overallAverage >= 65
              ? "B-"
              : overallAverage >= 60
                ? "C+"
                : overallAverage >= 55
                  ? "C"
                  : overallAverage >= 50
                    ? "C-"
                    : overallAverage >= 45
                      ? "D+"
                      : overallAverage >= 40
                        ? "D"
                        : overallAverage >= 35
                          ? "D-"
                          : "E";

  const handleGenerateReportCard = async () => {
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }

    toast.info("Generating report card...");

    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-report-card",
        {
          body: {
            studentId: selectedChildId,
            termId: selectedTermId,
          },
        }
      );

      if (error) throw error;

      // Sanitize server-supplied HTML before writing to a new window (XSS prevention)
      const sanitized = (data as string).replace(
        /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
        ""
      );

      // Open HTML in new window for printing
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(sanitized);
        printWindow.document.close();
        toast.success("Report card generated successfully");
      } else {
        // Fallback: download as HTML file
        const blob = new Blob([sanitized], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        const { downloadFile } = await import("@/lib/utils/download");
        downloadFile(url, `report-card-${selectedChildId}.html`);
        URL.revokeObjectURL(url);
        toast.success("Report card downloaded");
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      toast.error(`Failed to generate report card: ${errorMessage}`);
    }
  };

  const handleEmailReportCard = async () => {
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }
    if (!emailAddress) {
      toast.error("Please enter an email address");
      return;
    }

    try {
      await sendReportCardEmail.mutateAsync({
        studentId: selectedChildId,
        termId: selectedTermId,
        recipientEmail: emailAddress,
        recipientName: selectedChild?.profiles?.full_name,
      });
      setEmailDialogOpen(false);
      setEmailAddress("");
    } catch {
      // Error is handled by the hook
    }
  };

  const isLoading = childrenLoading || termsLoading || gradesLoading;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  const selectedChild = children?.find((c) => c.id === selectedChildId);
  const selectedTerm = terms?.find((t) => t.id === selectedTermId);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="View Grades"
        description="Track your child's academic performance"
      />

      {/* Child and Term Selectors */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {children && children.length > 1 && (
          <Card>
            <CardHeader>
              <CardTitle>Select Child</CardTitle>
            </CardHeader>
            <CardContent>
              <Select
                value={selectedChildId || ""}
                onValueChange={setSelectedChildId}
              >
                <SelectTrigger sx={{ minHeight: '44px' }}>
                  <SelectValue placeholder="Select a child" />
                </SelectTrigger>
                <SelectContent>
                  {children.map((child) => (
                    <SelectItem key={child.id} value={child.id}>
                      {child.profiles?.full_name} ({child.admission_number})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Select Term</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              value={selectedTermId || ""}
              onValueChange={setSelectedTermId}
            >
              <SelectTrigger sx={{ minHeight: '44px' }}>
                <SelectValue placeholder="Select a term" />
              </SelectTrigger>
              <SelectContent>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>
      </Box>

      {selectedChildId && selectedTermId && (
        <>
          {/* Overall Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Overall Performance</span>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button onClick={handleGenerateReportCard} variant="outline">
                    <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Generate Report Card
                  </Button>
                  <Button
                    onClick={() => setEmailDialogOpen(true)}
                    variant="outline"
                  >
                    <MailIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Email
                  </Button>
                </Box>
              </CardTitle>
              <CardDescription>
                {selectedChild?.profiles?.full_name} - {selectedTerm?.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                    Overall Average
                  </Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>
                    {overallAverage.toFixed(1)}%
                  </Box>
                </Box>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                    Overall Grade
                  </Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>{overallGrade}</Box>
                </Box>
                <Box sx={{ textAlign: 'center', p: 2, bgcolor: 'action.hover', borderRadius: '8px' }}>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>Subjects</Box>
                  <Box component="p" sx={{ fontSize: '2.25rem', fontWeight: 700 }}>
                    {subjectPerformance.length}
                  </Box>
                </Box>
              </Box>
              <Box sx={{ mt: 2 }}>
                <Progress value={overallAverage} sx={{ height: 12 }} />
              </Box>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          {subjectPerformance.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {subjectPerformance.map((subject) => (
                <Card key={subject.subjectCode}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <MenuBookIcon sx={{ height: 20, width: 20 }} />
                          {subject.subjectName} ({subject.subjectCode})
                        </CardTitle>
                        <CardDescription>
                          Average: {subject.average.toFixed(1)}% • Grade:{" "}
                          {subject.grade}
                        </CardDescription>
                      </div>
                      <Badge
                        variant={
                          subject.average >= 50 ? "default" : "destructive"
                        }
                      >
                        {subject.grade}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {subject.assessments.map((grade) => {
                        const percentage = grade.assessments?.max_marks
                          ? (Number(grade.marks_obtained) /
                            Number(grade.assessments.max_marks)) *
                          100
                          : 0;
                        const isPass = percentage >= 50;

                        return (
                          <Box
                            key={grade.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                            <Box sx={{ flex: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                <Box component="p" sx={{ fontWeight: 500 }}>
                                  {grade.assessments?.name}
                                </Box>
                                <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                                  {grade.assessments?.type}
                                </Badge>
                                {grade.assessments?.is_published && (
                                  <Badge variant="default" sx={{ fontSize: '0.75rem' }}>
                                    <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                                    Published
                                  </Badge>
                                )}
                              </Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                {grade.assessments?.due_date &&
                                  format(
                                    new Date(grade.assessments.due_date),
                                    "MMM d, yyyy"
                                  )}
                              </Box>
                              {grade.remarks && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5 }}>
                                  Remarks: {grade.remarks}
                                </Box>
                              )}
                            </Box>
                            <Box sx={{ textAlign: 'right' }}>
                              <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>
                                {grade.marks_obtained} /{" "}
                                {grade.assessments?.max_marks || 100}
                              </Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                {percentage.toFixed(1)}% • {grade.grade}
                              </Box>
                              <Badge
                                variant={isPass ? "default" : "destructive"}
                                sx={{ mt: 0.5 }}
                              >
                                {isPass ? "Pass" : "Fail"}
                              </Badge>
                            </Box>
                          </Box>
                        );
                      })}
                    </Box>
                    <Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                      <Progress value={subject.average} sx={{ height: 8 }} />
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Card>
              <CardContent sx={{ py: 6, textAlign: 'center' }}>
                <ErrorIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
                <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>
                  No grades available
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selectedTerm?.is_current
                    ? "Grades for this term have not been released yet."
                    : "No grades were released for this term."}
                </Box>
              </CardContent>
            </Card>
          )}

          {/* Performance Trends */}
          {performanceTrends && performanceTrends.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TrendingUpIcon sx={{ height: 20, width: 20 }} />
                  Academic Performance Trends
                </CardTitle>
                <CardDescription>
                  Performance over time across all terms
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TrendChart
                  title="Performance Over Time"
                  description="Average performance across terms"
                  data={performanceTrends.flatMap((item) =>
                    item.dates.map((date, index) => ({
                      date: format(new Date(date), "MMM yyyy"),
                      value: item.scores[index] || 0,
                    }))
                  )}
                  dataKey="value"
                  xAxisKey="date"
                />
              </CardContent>
            </Card>
          )}

          {/* Release Status Info */}
          {grades && grades.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 20, width: 20 }} />
                  Grade Release Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>
                      Released Grades:
                    </Box>
                    <Badge variant="default">
                      {
                        grades.filter(
                          (g) => g.assessments?.is_published === true
                        ).length
                      }{" "}
                      / {grades.length}
                    </Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    Only released grades are visible. Grades still in draft or
                    verification are hidden.
                  </Box>
                </Box>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {/* Email Report Card Dialog */}
      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Email Report Card</DialogTitle>
            <DialogDescription>
              Send the report card to an email address
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ py: 2 }}>
            <Label htmlFor="email-address">Email Address</Label>
            <Input
              id="email-address"
              type="email"
              placeholder="parent@example.com"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              sx={{ mt: 1 }}
            />
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
              The report card will be sent as a PDF attachment.
            </Box>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
            <Button variant="outline" onClick={() => setEmailDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEmailReportCard}
              disabled={sendReportCardEmail.isPending || !emailAddress}
            >
              {sendReportCardEmail.isPending ? "Sending..." : "Send Email"}
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
