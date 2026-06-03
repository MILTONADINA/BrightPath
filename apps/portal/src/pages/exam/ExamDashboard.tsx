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
import Box from "@mui/material/Box";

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

    const _now = new Date();
    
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
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="Exam Officer Dashboard"
          description="Manage school-wide assessments and verification"
        />
        <Card className="border-destructive">
          <CardContent sx={{ pt: 3 }}>
            <Box component="p" sx={{ color: 'error.main' }}>Failed to load assessment data. Please try again.</Box>
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Exam Officer Dashboard"
        description="Manage school-wide assessments and verification"
      />

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat, index) => (
          <Card key={index}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Recent Assessments */}
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle>Recent Assessments</CardTitle>
          <Button asChild variant="outline" size="sm">
            <Link to="/exam/assessments">View All</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentAssessments.length === 0 ? (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No assessments created yet.</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {recentAssessments.map((assessment) => (
                <Box 
                  key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {assessment.courses?.name || 'Unknown Course'} • 
                      {assessment.class_sections?.name || 'Unknown Class'}
                    </Box>
                  </div>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
                    <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {assessment.date ? format(parseISO(assessment.date), 'MMM d, yyyy') : 'No date'}
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Coverage Matrix */}
      <Card>
        <CardHeader>
          <CardTitle>Assessment Coverage</CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
            Assessment coverage by subject and class
          </Box>
          {assessments && assessments.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 1 }}>
              {/* Group by course */}
              {Object.entries(
                assessments.reduce((acc: Record<string, number>, a) => {
                  const courseName = a.courses?.name || 'Uncategorized';
                  acc[courseName] = (acc[courseName] || 0) + 1;
                  return acc;
                }, {})
              ).slice(0, 6).map(([course, count]) => (
                <Box key={course} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{course}</Box>
                  <Badge variant="outline">{count as number}</Badge>
                </Box>
              ))}
            </Box>
          ) : (
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              No assessments available to show coverage.
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
