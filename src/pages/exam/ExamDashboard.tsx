/**
 * Exam Officer Dashboard
 * School-wide assessment management and verification
 * Wired to live database data via useAssessments hook
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAssessments } from "@/hooks/useGrades";
import { useMemo } from "react";
import { format, isFuture, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function ExamDashboard() {
  const { data: assessments, isLoading, error } = useAssessments();

  // Calculate stats from live data
  const stats = useMemo(() => {
    if (!assessments || assessments.length === 0) {
      return {
        totalAssessments: 0,
        pendingVerification: 0,
        verified: 0,
        upcomingExams: 0,
      };
    }

    const now = new Date();
    
    return {
      totalAssessments: assessments.length,
      pendingVerification: assessments.filter(a => 
        a.status === 'pending' || a.status === 'submitted' || a.status === 'draft'
      ).length,
      verified: assessments.filter(a => 
        a.status === 'verified' || a.status === 'published'
      ).length,
      upcomingExams: assessments.filter(a => {
        try {
          const assessmentDate = parseISO(a.date);
          return isFuture(assessmentDate);
        } catch {
          return false;
        }
      }).length,
    };
  }, [assessments]);

  const recentAssessments = useMemo(() => {
    if (!assessments) return [];
    return assessments.slice(0, 5);
  }, [assessments]);

  const statCards = [
    { 
      label: "Total Assessments", 
      value: stats.totalAssessments.toString(), 
      icon: AssignmentTurnedInIcon, 
      color: "text-primary" 
    },
    { 
      label: "Pending Verification", 
      value: stats.pendingVerification.toString(), 
      icon: ErrorIcon, 
      color: "text-warning" 
    },
    { 
      label: "Verified", 
      value: stats.verified.toString(), 
      icon: CheckCircleIcon, 
      color: "text-success" 
    },
    { 
      label: "Upcoming Exams", 
      value: stats.upcomingExams.toString(), 
      icon: CalendarTodayIcon, 
      color: "text-accent" 
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Exam Officer Dashboard"
          description="Manage school-wide assessments and verification"
        />
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-destructive">Failed to load assessment data. Please try again.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Officer Dashboard"
        description="Manage school-wide assessments and verification"
      />

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Assessments */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Assessments</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link to="/exam/assessments">View All</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentAssessments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No assessments created yet.</p>
          ) : (
            <div className="space-y-3">
              {recentAssessments.map((assessment) => (
                <div 
                  key={assessment.id} 
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div>
                    <p className="font-medium">{assessment.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {assessment.courses?.name || 'Unknown Course'} • 
                      {assessment.class_sections?.name || 'Unknown Class'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge 
                      variant={
                        assessment.status === 'verified' || assessment.status === 'published' 
                          ? 'default' 
                          : assessment.status === 'pending' || assessment.status === 'submitted'
                          ? 'secondary'
                          : 'outline'
                      }
                    >
                      {assessment.status || 'draft'}
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      {assessment.date ? format(parseISO(assessment.date), 'MMM d, yyyy') : 'No date'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Coverage Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Coverage</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Assessment coverage by subject and class
          </p>
          {assessments && assessments.length > 0 ? (
            <div className="grid gap-2 md:grid-cols-3">
              {/* Group by course */}
              {Object.entries(
                assessments.reduce((acc: Record<string, number>, a) => {
                  const courseName = a.courses?.name || 'Uncategorized';
                  acc[courseName] = (acc[courseName] || 0) + 1;
                  return acc;
                }, {})
              ).slice(0, 6).map(([course, count]) => (
                <div key={course} className="flex items-center justify-between p-2 border rounded">
                  <span className="text-sm font-medium">{course}</span>
                  <Badge variant="outline">{count as number}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No assessments available to show coverage.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
