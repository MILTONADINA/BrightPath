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

interface ClassItem { id: string; name: string; capacity?: number; room_number?: string; grade_levels?: { name: string }; academic_years?: { name: string }; _count?: { student_enrollments: number }; }

export default function ClassesManager() {
  const { t } = useTranslation('pages');
  const { classes, isLoading, error } = useClasses();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Classes Manager" description="View and manage school classes" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
            <ClassIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedClasses.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Students</CardTitle>
            <PeopleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{totalStudents}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Capacity</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalCapacity}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Room</CardTitle>
            <MeetingRoomIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{withRoom.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Classes</CardTitle><CardDescription>{typedClasses.length} classes</CardDescription></CardHeader>
        <CardContent>
          {typedClasses.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Grade Level</TableHead><TableHead>Room</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Students</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedClasses.map((cls) => (
                  <TableRow key={cls.id}>
                    <TableCell className="font-medium">{cls.name}</TableCell>
                    <TableCell><Badge variant="outline">{cls.grade_levels?.name || "-"}</Badge></TableCell>
                    <TableCell>{cls.room_number || "-"}</TableCell>
                    <TableCell className="text-center">{cls.capacity || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className="bg-green-100 text-green-800">{cls._count?.student_enrollments || 0}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><ClassIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No classes</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
