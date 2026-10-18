/**
 * Teacher My Classes Page
 * View rosters and student summaries for assigned classes
 */

import { useState, useMemo } from "react";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";

import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAuth } from "@/contexts/AuthContext";
import { useTeacherClasses, useClassRoster } from "@/hooks/useTeacherPortal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

interface ClassWithDetails {
  id: string;
  name: string;
  program?: string;
  studentCount: number;
  courses: { id: string; name: string; code: string }[];
}

interface _Student {
  id: string;
  admission_number: string;
  profiles?: {
    full_name?: string;
    email?: string;
  } | null;
}

const MyClasses = () => {
  const navigate = useNavigate();
  useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedClass, setSelectedClass] = useState<ClassWithDetails | null>(null);
  const [rosterDialogOpen, setRosterDialogOpen] = useState(false);

  // Get teacher's classes from timetable_entries
  // Teacher is linked via staff table (teacher_id in timetable_entries refers to staff.id)
  const { data: teacherClasses, isLoading: classesLoading, error: classesError, refetch: refetchClasses } = useTeacherClasses();

  // Get roster for selected class
  const { data: roster, isLoading: rosterLoading, error: rosterError, refetch: refetchRoster } = useClassRoster(selectedClass?.id);

  // Filter classes by search
  const filteredClasses = useMemo(() => {
    if (!teacherClasses) return [];
    if (!searchQuery) return teacherClasses;

    const query = searchQuery.toLowerCase();
    return teacherClasses.filter((c) => {
      return (
        c.name.toLowerCase().includes(query) ||
        c.program?.toLowerCase().includes(query) ||
        c.courses.some((course) => course.name.toLowerCase().includes(query))
      );
    });
  }, [teacherClasses, searchQuery]);

  const openRoster = (classData: ClassWithDetails) => {
    setSelectedClass(classData);
    setRosterDialogOpen(true);
  };

  const readError = classesError || rosterError;
  // INV-TRUTH-001: failed class/roster reads are unavailable, not no assigned classes.
  if (readError) return <ErrorState error={readError} retry={() => { void refetchClasses(); if (selectedClass) void refetchRoster(); }} />;

  if (classesLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
          <Skeleton sx={{ height: 192 }} />
          <Skeleton sx={{ height: 192 }} />
          <Skeleton sx={{ height: 192 }} />
        </Box>
      </Box>
    );
  }

  if (!teacherClasses || teacherClasses.length === 0) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <PageHeader
          title="My Classes"
          description="View rosters and student summaries for your classes"
        />
        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            No classes assigned. Classes will appear here once you are assigned to teach them.
          </AlertDescription>
        </Alert>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="My Classes"
        description="View rosters and student summaries for your classes"
      />

      {/* Search */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ position: 'relative' }}>
            <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search classes or courses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{ pl: 5 }}
            />
          </Box>
        </CardContent>
      </Card>

      {/* Class Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {filteredClasses.map((classData) => (
          <Card key={classData.id} sx={{ transition: 'box-shadow .2s', '&:hover': { boxShadow: 3 } }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <SchoolIcon sx={{ height: 20, width: 20 }} />
                    {classData.name}
                  </CardTitle>
                  <CardDescription>
                    {classData.program && <span>{classData.program} • </span>}
                    {classData.studentCount} students enrolled
                  </CardDescription>
                </div>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* Courses taught */}
              <div>
                <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Courses</Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {classData.courses.map((course) => (
                    <Badge key={course.id} variant="outline" sx={{ fontSize: '0.75rem' }}>
                      {course.code || course.name}
                    </Badge>
                  ))}
                </Box>
              </div>

              {/* Actions */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                <Button
                  variant="outline"
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => openRoster(classData)}
                >
                  <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  View Roster
                  <ChevronRightIcon sx={{ ml: 'auto', height: 16, width: 16 }} />
                </Button>
                <Button
                  variant="outline"
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => { void navigate(`/teacher/attendance?class=${classData.id}`); }}
                >
                  <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Mark Attendance
                  <ChevronRightIcon sx={{ ml: 'auto', height: 16, width: 16 }} />
                </Button>
                <Button
                  variant="outline"
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => { void navigate(`/teacher/grade-entry?class=${classData.id}`); }}
                >
                  <AssignmentTurnedInIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Grade Entry
                  <ChevronRightIcon sx={{ ml: 'auto', height: 16, width: 16 }} />
                </Button>
                <Button
                  variant="outline"
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => { void navigate(`/teacher/assignments?class=${classData.id}`); }}
                >
                  <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Assignments
                  <ChevronRightIcon sx={{ ml: 'auto', height: 16, width: 16 }} />
                </Button>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Roster Dialog */}
      <Dialog open={rosterDialogOpen} onOpenChange={setRosterDialogOpen}>
        <DialogContent sx={{ maxWidth: '2xl', maxHeight: '80vh', overflowY: 'auto' }}>
          <DialogHeader>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20 }} />
              Class Roster - {selectedClass?.name}
            </DialogTitle>
            <DialogDescription>
              {selectedClass?.studentCount} students enrolled
              {selectedClass?.program && ` • ${selectedClass.program}`}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ py: 2 }}>
            {rosterLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
                <Box sx={{  animation: 'spin 1s linear infinite' ,  height: '32px', width: '32px', borderColor: 'primary.main', borderRadius: '9999px'  }}/>
              </Box>
            ) : roster && roster.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Admission No.</TableHead>
                    <TableHead>Student Name</TableHead>
                    <TableHead>Email</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roster.map((student, index) => (
                    <TableRow key={student.id}>
                      <TableCell sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                        {index + 1}
                      </TableCell>
                      <TableCell sx={{ fontFamily: 'monospace' }}>
                        {student.admission_number}
                      </TableCell>
                      <TableCell sx={{ fontWeight: 500 }}>
                        {student.profiles?.full_name || "Unknown"}
                      </TableCell>
                      <TableCell sx={{ color: 'text.secondary' }}>
                        {student.profiles?.email || "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <Alert>
                <ErrorIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>No students enrolled in this class.</AlertDescription>
              </Alert>
            )}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  );
};

export default MyClasses;
