/**
 * Classes Manager
 * View and manage school classes
 */

import ClassIcon from "@mui/icons-material/Class";
import { ErrorState } from "@/components/shared/ErrorState";
import PeopleIcon from "@mui/icons-material/People";
import MeetingRoomIcon from "@mui/icons-material/MeetingRoom";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useClasses } from "@/hooks/useClasses";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface ClassItem { id: string; name: string; capacity?: number; room_number?: string; grade_levels?: { name: string }; academic_years?: { name: string }; _count?: { student_enrollments: number }; }

export default function ClassesManager() {
  const { t } = useTranslation('pages');
  const { classes, isLoading, error } = useClasses();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedClasses = (classes || []) as ClassItem[];
  const totalCapacity = typedClasses.reduce((s, c) => s + (c.capacity || 0), 0);
  const totalStudents = typedClasses.reduce((s, c) => s + (c._count?.student_enrollments || 0), 0);
  const withRoom = typedClasses.filter(c => c.room_number);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Classes Manager" description="View and manage school classes" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Classes</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedClasses.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{totalStudents}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Capacity</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalCapacity}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Room</CardTitle>
            <MeetingRoomIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{withRoom.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Classes</CardTitle><CardDescription>{typedClasses.length} classes</CardDescription></CardHeader>
        <CardContent>
          {typedClasses.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Grade Level</TableHead><TableHead>Room</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Students</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedClasses.map((cls) => (
                  <TableRow key={cls.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{cls.name}</TableCell>
                    <TableCell><Badge variant="outline">{cls.grade_levels?.name || "-"}</Badge></TableCell>
                    <TableCell>{cls.room_number || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{cls.capacity || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>{cls._count?.student_enrollments || 0}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><ClassIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No classes</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
