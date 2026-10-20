/**
 * Classes Overview, Recent Activity, Class Performance, and Pending Assessments
 * for Teacher Home dashboard
 */

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { onActivate } from "@/lib/a11y/activate";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";
import { format } from "date-fns";
import Box from "@mui/material/Box";

interface ClassItem {
  id: string;
  name?: string;
  gradeLevel?: string;
  subject?: string;
  studentCount: number;
}

interface ActivityItem {
  id: string;
  action: string;
  created_at: string;
  metadata?: { description?: string } | null;
}

interface PerformanceItem {
  class_name?: string;
  course_name?: string;
  average_grade?: number;
  trend?: string;
  [key: string]: unknown;
}

interface PendingAssessment {
  id: string;
  name?: string;
  title?: string;
  classes?: { name?: string };
  subjects?: { name?: string };
  [key: string]: unknown;
}

interface ClassesAndActivityProps {
  teacherClasses: ClassItem[] | undefined;
  recentActivity: ActivityItem[] | undefined;
  activityError: Error | null;
  classPerformance: PerformanceItem[] | undefined;
  classPerformanceError: Error | null;
  pendingAssessments: PendingAssessment[];
}

export function ClassesAndActivity({
  teacherClasses,
  recentActivity,
  activityError,
  classPerformance,
  classPerformanceError,
  pendingAssessments,
}: ClassesAndActivityProps) {
  const navigate = useNavigate();

  return (
    <>
      {/* Classes Overview */}
      <Card>
        <CardHeader>
          <CardTitle>My Classes</CardTitle>
          <CardDescription>Classes you're currently teaching</CardDescription>
        </CardHeader>
        <CardContent>
          {teacherClasses && teacherClasses.length > 0 ? (
            <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
              {teacherClasses.map((classItem) => (
                <Card key={classItem.id} sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => { void navigate(`/teacher/my-classes?class=${classItem.id}`); }} role="button" tabIndex={0} onKeyDown={onActivate(() => { void navigate(`/teacher/my-classes?class=${classItem.id}`); })}>
                  <CardHeader>
                    <CardTitle sx={{ fontSize: '1rem' }}>{classItem.name}</CardTitle>
                    <CardDescription>{classItem.gradeLevel}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{classItem.subject}</Box>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            void navigate(`/teacher/attendance?class=${classItem.id}`); // void: navigate does not reject
                          }}
                        >
                          <AssignmentTurnedInIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Attendance
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            void navigate(`/teacher/grade-entry?class=${classItem.id}`); // void: navigate does not reject
                          }}
                        >
                          <DescriptionIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                          Grades
                        </Button>
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          ) : (
            <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
              <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <p>No classes assigned yet</p>
              <Box component="p" sx={{ fontSize: '0.875rem', mt: 1 }}>Contact your administrator to be assigned to classes</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity & Class Performance */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Your recent teaching activities</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {activityError ? (
              <ErrorState
                error={activityError}
                title="Failed to load activity"
                message="Unable to load recent activity."
                sx={{ minHeight: '100px' }}
              />
            ) : recentActivity && recentActivity.length > 0 ? (
              recentActivity.map((activity) => (
                <Box key={activity.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, fontSize: '0.875rem', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{activity.metadata?.description || activity.action}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {format(new Date(activity.created_at), "MMM d, h:mm a")}
                    </Box>
                  </Box>
                </Box>
              ))
            ) : (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>No recent activity</Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/teacher/home"); }}>
              View All Activity <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Class Performance Overview</CardTitle>
            <CardDescription>Average grades by class and subject</CardDescription>
          </CardHeader>
          <CardContent>
            {classPerformanceError ? (
              <ErrorState
                error={classPerformanceError}
                title="Failed to load performance data"
                message="Unable to load class performance overview."
                sx={{ minHeight: '100px' }}
              />
            ) : classPerformance && classPerformance.length > 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {classPerformance.slice(0, 5).map((perf, index: number) => (
                  <Box key={index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{perf.class_name}</Box>
                      <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{perf.course_name}</Box>
                    </div>
                    <Box sx={{ textAlign: 'right' }}>
                      <Box component="p" sx={{ fontWeight: 600 }}>{perf.average_grade}%</Box>
                      <Badge variant={perf.trend === "up" ? "default" : perf.trend === "down" ? "destructive" : "secondary"} sx={{ fontSize: '0.75rem' }}>
                        {perf.trend}
                      </Badge>
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                <p>No performance data available yet</p>
              </Box>
            )}
            <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/teacher/analytics"); }}>
              View Detailed Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </CardContent>
        </Card>
      </Box>

      {/* Pending Assessments */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Assessments</CardTitle>
          <CardDescription>Assessments requiring your attention</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingAssessments.length > 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {pendingAssessments.slice(0, 5).map((assessment) => (
                <Box key={assessment.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500, fontSize: '0.875rem' }}>{assessment.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {assessment.classes?.name} • {assessment.subjects?.name}
                    </Box>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { void navigate(`/teacher/grade-entry/${assessment.id}`); }}
                  >
                    Grade
                  </Button>
                </Box>
              ))}
            </Box>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              <p>All assessments are up to date</p>
            </Box>
          )}
          <Button variant="ghost" size="sm" sx={{ width: '100%', mt: 1 }} onClick={() => { void navigate("/teacher/assessments"); }}>
            View All Assessments <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
