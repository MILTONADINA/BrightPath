/**
 * Teacher Courses
 * View teacher subject assignments and available courses
 */

import BookIcon from "@mui/icons-material/Book";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import ClassIcon from "@mui/icons-material/Class";
import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAvailableSubjects, useAvailableClasses, useTeacherCourses } from "@/hooks/useTeacherCourses";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Subject { id: string; name: string; code: string; category?: string; }
interface ClassItem { id: string; name: string; code: string; grade_levels?: { name: string } | null; }

export default function TeacherCoursesPage() {
  const { t } = useTranslation('pages');
  const { user, error: authError } = useAuth();
  const { data: subjects, isLoading: subjectsLoading, error: subjectsError } = useAvailableSubjects();
  const { data: classes, isLoading: classesLoading, error: classesError } = useAvailableClasses();
  const { data: mySubjects, isLoading: myLoading, error: myError } = useTeacherCourses(user?.id);

  const isLoading = subjectsLoading || classesLoading || myLoading;

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }

  // Error state
  if (authError || subjectsError || classesError || myError) {
    return (
      <ErrorState
        error={authError || subjectsError || classesError || myError}
        title="Failed to load courses"
        message="Please try again or contact support."
      />
    );
  }
  const typedSubjects = (subjects || []) as Subject[];
  const typedClasses = (classes || []) as ClassItem[];
  const typedMySubjects = (mySubjects || []) as Subject[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Courses & Subjects" description="View subjects, classes, and assignments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Available Subjects</CardTitle>
            <BookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedSubjects.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Classes</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedClasses.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>My Subjects</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedMySubjects.length}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="subjects" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="subjects">Subjects</TabsTrigger><TabsTrigger value="classes">Classes</TabsTrigger><TabsTrigger value="my">My Assignments</TabsTrigger></TabsList>

        <TabsContent value="subjects">
          <Card>
            <CardHeader><CardTitle>Available Subjects</CardTitle><CardDescription>{typedSubjects.length} subjects</CardDescription></CardHeader>
            <CardContent>
              {typedSubjects.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Category</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedSubjects.map((subj) => (
                      <TableRow key={subj.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{subj.name}</TableCell>
                        <TableCell><Badge variant="outline">{subj.code}</Badge></TableCell>
                        <TableCell>{subj.category || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={BookIcon}
                  title="No subjects"
                  description="No subjects are available."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="classes">
          <Card>
            <CardHeader><CardTitle>Classes</CardTitle><CardDescription>{typedClasses.length} classes</CardDescription></CardHeader>
            <CardContent>
              {typedClasses.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Grade</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedClasses.map((cls) => (
                      <TableRow key={cls.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{cls.name}</TableCell>
                        <TableCell><Badge variant="outline">{cls.code}</Badge></TableCell>
                        <TableCell>{cls.grade_levels?.name || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={ClassIcon}
                  title="No classes"
                  description="No classes are available."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="my">
          <Card>
            <CardHeader><CardTitle>My Assignments</CardTitle><CardDescription>{typedMySubjects.length} assigned subjects</CardDescription></CardHeader>
            <CardContent>
              {typedMySubjects.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Subject</TableHead><TableHead>Code</TableHead><TableHead>Category</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedMySubjects.map((subj) => (
                      <TableRow key={subj.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{subj.name}</TableCell>
                        <TableCell><Badge variant="outline">{subj.code}</Badge></TableCell>
                        <TableCell>{subj.category || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={SchoolIcon}
                  title="No assigned subjects"
                  description="You have not been assigned any subjects yet."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
