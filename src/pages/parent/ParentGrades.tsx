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
import { supabase } from "@/integrations/supabase/client";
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
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("terms")
        .select("id, name, number, start_date, end_date, is_current")
        .eq("tenant_id", profile.tenant_id)
        .order("number", { ascending: true });

      if (error) throw error;
      return data || [];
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

      const { data, error } = await supabase
        .from("grades")
        .select(
          `
          id,
          marks_obtained,
          grade,
          remarks,
          subjects(
            name,
            code
          ),
          assessments!inner(
            id,
            name,
            type,
            max_marks,
            due_date,
            is_published,
            term_id
          )
        `
        )
        .eq("student_id", selectedChildId)
        .eq("assessments.term_id", selectedTermId)
        .eq("assessments.is_published", true) // Only published grades
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as GradeWithDetails[];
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

      // Open HTML in new window for printing
      const printWindow = window.open("", "_blank");
      if (printWindow) {
        printWindow.document.write(data);
        printWindow.document.close();
        toast.success("Report card generated successfully");
      } else {
        // Fallback: download as HTML file
        const blob = new Blob([data], { type: "text/html" });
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
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  const selectedChild = children?.find((c) => c.id === selectedChildId);
  const selectedTerm = terms?.find((t) => t.id === selectedTermId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="View Grades"
        description="Track your child's academic performance"
      />

      {/* Child and Term Selectors */}
      <div className="grid gap-4 md:grid-cols-2">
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
                <SelectTrigger className="min-h-[44px]">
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
              <SelectTrigger className="min-h-[44px]">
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
      </div>

      {selectedChildId && selectedTermId && (
        <>
          {/* Overall Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Overall Performance</span>
                <div className="flex gap-2">
                  <Button onClick={handleGenerateReportCard} variant="outline">
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Generate Report Card
                  </Button>
                  <Button
                    onClick={() => setEmailDialogOpen(true)}
                    variant="outline"
                  >
                    <MailIcon className="mr-2 h-4 w-4" />
                    Email
                  </Button>
                </div>
              </CardTitle>
              <CardDescription>
                {selectedChild?.profiles?.full_name} - {selectedTerm?.name}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">
                    Overall Average
                  </p>
                  <p className="text-4xl font-bold">
                    {overallAverage.toFixed(1)}%
                  </p>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">
                    Overall Grade
                  </p>
                  <p className="text-4xl font-bold">{overallGrade}</p>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-2">Subjects</p>
                  <p className="text-4xl font-bold">
                    {subjectPerformance.length}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <Progress value={overallAverage} className="h-3" />
              </div>
            </CardContent>
          </Card>

          {/* Subject Performance */}
          {subjectPerformance.length > 0 ? (
            <div className="space-y-4">
              {subjectPerformance.map((subject) => (
                <Card key={subject.subjectCode}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <MenuBookIcon className="h-5 w-5" />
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
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {subject.assessments.map((grade) => {
                        const percentage = grade.assessments?.max_marks
                          ? (Number(grade.marks_obtained) /
                            Number(grade.assessments.max_marks)) *
                          100
                          : 0;
                        const isPass = percentage >= 50;

                        return (
                          <div
                            key={grade.id}
                            className="flex items-center justify-between p-3 border rounded-lg"
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-medium">
                                  {grade.assessments?.name}
                                </p>
                                <Badge variant="outline" className="text-xs">
                                  {grade.assessments?.type}
                                </Badge>
                                {grade.assessments?.is_published && (
                                  <Badge variant="default" className="text-xs">
                                    <CheckCircleIcon className="h-3 w-3 mr-1" />
                                    Published
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {grade.assessments?.due_date &&
                                  format(
                                    new Date(grade.assessments.due_date),
                                    "MMM d, yyyy"
                                  )}
                              </p>
                              {grade.remarks && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  Remarks: {grade.remarks}
                                </p>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="text-lg font-bold">
                                {grade.marks_obtained} /{" "}
                                {grade.assessments?.max_marks || 100}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {percentage.toFixed(1)}% • {grade.grade}
                              </p>
                              <Badge
                                variant={isPass ? "default" : "destructive"}
                                className="mt-1"
                              >
                                {isPass ? "Pass" : "Fail"}
                              </Badge>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="mt-4 pt-4 border-t">
                      <Progress value={subject.average} className="h-2" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <ErrorIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground mb-2">
                  No grades available
                </p>
                <p className="text-sm text-muted-foreground">
                  {selectedTerm?.is_current
                    ? "Grades for this term have not been released yet."
                    : "No grades were released for this term."}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Performance Trends */}
          {performanceTrends && performanceTrends.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUpIcon className="h-5 w-5" />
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
                <CardTitle className="flex items-center gap-2">
                  <AccessTimeIcon className="h-5 w-5" />
                  Grade Release Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Released Grades:
                    </span>
                    <Badge variant="default">
                      {
                        grades.filter(
                          (g) => g.assessments?.is_published === true
                        ).length
                      }{" "}
                      / {grades.length}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Only released grades are visible. Grades still in draft or
                    verification are hidden.
                  </p>
                </div>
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
          <div className="py-4">
            <Label htmlFor="email-address">Email Address</Label>
            <Input
              id="email-address"
              type="email"
              placeholder="parent@example.com"
              value={emailAddress}
              onChange={(e) => setEmailAddress(e.target.value)}
              className="mt-2"
            />
            <p className="text-xs text-muted-foreground mt-2">
              The report card will be sent as a PDF attachment.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEmailDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleEmailReportCard}
              disabled={sendReportCardEmail.isPending || !emailAddress}
            >
              {sendReportCardEmail.isPending ? "Sending..." : "Send Email"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
