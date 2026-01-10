/**
 * Timetable Viewer
 * View class and teacher timetables
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import ClassIcon from "@mui/icons-material/Class";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTimetableSlots } from "@/hooks/useTimetable";
import { useTranslation } from "react-i18next";

interface TimetableEntry { id: string; day_of_week: string; period_number: number; start_time: string; end_time: string; room?: string | null; subjects?: { name: string; code: string } | null; classes?: { name: string } | null; staff?: { profiles?: { full_name: string } | null } | null; }

const DAY_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday"];

export default function TimetableViewer() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");

  const { data: classEntries, isLoading: classEntriesLoading, error: classEntriesError } = useTimetableSlots(classId || undefined);
  const { data: teacherEntries, isLoading: teacherEntriesLoading, error: teacherEntriesError } = useTimetableSlots(undefined, teacherId || undefined);

  const typedClassEntries = (classEntries || []) as TimetableEntry[];
  const typedTeacherEntries = (teacherEntries || []) as TimetableEntry[];

  const sortEntries = (entries: TimetableEntry[]) => {
    return [...entries].sort((a, b) => {
      const dayDiff = DAY_ORDER.indexOf(a.day_of_week?.toLowerCase() || "") - DAY_ORDER.indexOf(b.day_of_week?.toLowerCase() || "");
      if (dayDiff !== 0) return dayDiff;
      return (a.period_number || 0) - (b.period_number || 0);
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Timetable Viewer" description="View class and teacher schedules" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Class Entries</CardTitle>
            <ClassIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedClassEntries.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Teacher Entries</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedTeacherEntries.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Days</CardTitle>
            <CalendarTodayIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">5</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Periods</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{Math.max(...typedClassEntries.map(e => e.period_number), 0) || 8}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="class" className="space-y-4">
        <TabsList><TabsTrigger value="class">By Class</TabsTrigger><TabsTrigger value="teacher">By Teacher</TabsTrigger></TabsList>

        <TabsContent value="class">
          <div className="space-y-4">
            <div className="space-y-2 max-w-md">
              <Label>Class ID</Label>
              <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
            </div>

            {classId && classLoading && <div className="flex items-center justify-center min-h-[100px]"><CircularProgress className="h-6 w-6 animate-spin text-primary" /></div>}

            {classId && !classLoading && (
              <Card>
                <CardHeader><CardTitle>Class Timetable</CardTitle><CardDescription>{typedClassEntries.length} entries</CardDescription></CardHeader>
                <CardContent>
                  {typedClassEntries.length > 0 ? (
                    <Table>
                      <TableHeader><TableRow><TableHead>Day</TableHead><TableHead>Period</TableHead><TableHead>Time</TableHead><TableHead>Subject</TableHead><TableHead>Teacher</TableHead><TableHead>Room</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {sortEntries(typedClassEntries).map((entry) => (
                          <TableRow key={entry.id}>
                            <TableCell className="capitalize">{entry.day_of_week}</TableCell>
                            <TableCell>{entry.period_number}</TableCell>
                            <TableCell>{entry.start_time} - {entry.end_time}</TableCell>
                            <TableCell><Badge variant="outline">{entry.subjects?.name || "-"}</Badge></TableCell>
                            <TableCell>{entry.staff?.profiles?.full_name || "-"}</TableCell>
                            <TableCell>{entry.room || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (<div className="text-center py-8 text-muted-foreground">No entries</div>)}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="teacher">
          <div className="space-y-4">
            <div className="space-y-2 max-w-md">
              <Label>Teacher ID</Label>
              <Input value={teacherId} onChange={(e) => setTeacherId(e.target.value)} placeholder="Enter teacher/staff ID..." />
            </div>

            {teacherId && teacherLoading && <div className="flex items-center justify-center min-h-[100px]"><CircularProgress className="h-6 w-6 animate-spin text-primary" /></div>}

            {teacherId && !teacherLoading && (
              <Card>
                <CardHeader><CardTitle>Teacher Timetable</CardTitle><CardDescription>{typedTeacherEntries.length} entries</CardDescription></CardHeader>
                <CardContent>
                  {typedTeacherEntries.length > 0 ? (
                    <Table>
                      <TableHeader><TableRow><TableHead>Day</TableHead><TableHead>Period</TableHead><TableHead>Time</TableHead><TableHead>Subject</TableHead><TableHead>Class</TableHead><TableHead>Room</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {sortEntries(typedTeacherEntries).map((entry) => (
                          <TableRow key={entry.id}>
                            <TableCell className="capitalize">{entry.day_of_week}</TableCell>
                            <TableCell>{entry.period_number}</TableCell>
                            <TableCell>{entry.start_time} - {entry.end_time}</TableCell>
                            <TableCell><Badge variant="outline">{entry.subjects?.name || "-"}</Badge></TableCell>
                            <TableCell>{entry.classes?.name || "-"}</TableCell>
                            <TableCell>{entry.room || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (<div className="text-center py-8 text-muted-foreground">No entries</div>)}
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
