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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Courses & Subjects" description="View subjects, classes, and assignments" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Available Subjects</CardTitle>
            <BookIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedSubjects.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Classes</CardTitle>
            <ClassIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedClasses.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">My Subjects</CardTitle>
            <SchoolIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedMySubjects.length}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="subjects" className="space-y-4">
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
                        <TableCell className="font-medium">{subj.name}</TableCell>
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
                        <TableCell className="font-medium">{cls.name}</TableCell>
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
                        <TableCell className="font-medium">{subj.name}</TableCell>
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
    </div>
  );
}
