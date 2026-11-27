/**
 * Course Overview Tab
 * Displays courses and sections for the department chair dashboard.
 * Feature 62 FR-008: also shows the programme's own versioned curriculum rule
 * (duration, credit, grading, practical, attachment) with no example fallback.
 * The programme comes from the `programmeId` prop or the
 * `?universityProgramme=<id>` link parameter (same convention as the
 * authority-rules screen).
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import type { Course, CourseSection } from "@/hooks/useUniversity";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ProgrammeCurriculumRulePanel } from "./ProgrammeCurriculumRulePanel";

/** A course section as listed for the chair; the instructor link is optional. */
type Section = CourseSection & { instructor_id?: string };

interface CourseOverviewTabProps {
  courses: Course[] | undefined;
  coursesLoading?: boolean;
  onCreateSection: (courseId: string, sectionNumber: string) => void;
  /** University programme whose curriculum rule governs; never defaulted. */
  programmeId?: string | null;
}

export function CourseOverviewTab({ courses, coursesLoading, onCreateSection, programmeId }: CourseOverviewTabProps) {
  const organizationId = useAuth().getCurrentOrganizationId();
  const [searchParams] = useSearchParams();
  const programme = programmeId ?? searchParams.get("universityProgramme");
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Card>
      <CardHeader>
        <CardTitle>Programme curriculum rule</CardTitle>
        <CardDescription>Duration, credit and grading come only from the programme&apos;s own rule version</CardDescription>
      </CardHeader>
      <CardContent>
        <ProgrammeCurriculumRulePanel organizationId={organizationId} programmeId={programme} />
      </CardContent>
    </Card>
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MenuBookIcon sx={{ height: 20, width: 20 }} />
          Courses &amp; Sections
        </CardTitle>
        <CardDescription>Manage department courses and their sections</CardDescription>
      </CardHeader>
      <CardContent>
        {coursesLoading ? (
          <p>Loading courses...</p>
        ) : courses && courses.length > 0 ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {courses.map((course: Course) => (
              <Box key={course.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <div>
                    <Box component="h4" sx={{ fontWeight: 500 }}>{course.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {course.code} • {course.credits} credits
                    </Box>
                  </div>
                  <Badge variant={course.is_active ? "default" : "secondary"}>
                    {course.course_sections?.length || 0} sections
                  </Badge>
                </Box>

                {course.course_sections && course.course_sections.length > 0 ? (
                  <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 1 }}>
                    {course.course_sections.map((section: Section) => (
                      <Box
                        key={section.id} sx={{ p: 1.5, borderRadius: '6px', bgcolor: 'action.hover' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                          <Box component="span" sx={{ fontWeight: 500 }}>
                            Section {section.section_number}
                          </Box>
                          <Badge
                            variant={
                              section.status === "open"
                                ? "default"
                                : section.status === "closed"
                                ? "secondary"
                                : "destructive"
                            }
                            sx={{ fontSize: '0.75rem' }}
                          >
                            {section.status}
                          </Badge>
                        </Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
                          Enrollment: {section.current_enrollment}/{section.max_enrollment}
                        </Box>
                        <Progress
                          value={section.max_enrollment ? ((section.current_enrollment ?? 0) / section.max_enrollment) * 100 : 0}
                          sx={{ height: 6 }}
                        />
                        {!section.instructor_id && (
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1, color: 'orange.600', fontSize: '0.75rem' }}>
                            <ErrorIcon sx={{ height: 12, width: 12 }} />
                            No instructor assigned
                          </Box>
                        )}
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                    <AccessTimeIcon sx={{ height: 16, width: 16 }} />
                    No sections created for this semester
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => onCreateSection(course.id, "A")}
                    >
                      Create Section
                    </Button>
                  </Box>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
            <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
            <p>No courses in department</p>
          </Box>
        )}
      </CardContent>
    </Card>
    </Box>
  );
}
