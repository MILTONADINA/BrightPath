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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Timetable Viewer" description="View class and teacher schedules" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Class Entries</CardTitle>
            <ClassIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedClassEntries.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Teacher Entries</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedTeacherEntries.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Days</CardTitle>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>5</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Periods</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{Math.max(...typedClassEntries.map(e => e.period_number), 0) || 8}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="class" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="class">By Class</TabsTrigger><TabsTrigger value="teacher">By Teacher</TabsTrigger></TabsList>

        <TabsContent value="class">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
              <Label>Class ID</Label>
              <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID..." />
            </Box>

            {classId && classLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100px' }}><CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>}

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
                            <TableCell sx={{ textTransform: 'capitalize' }}>{entry.day_of_week}</TableCell>
                            <TableCell>{entry.period_number}</TableCell>
                            <TableCell>{entry.start_time} - {entry.end_time}</TableCell>
                            <TableCell><Badge variant="outline">{entry.subjects?.name || "-"}</Badge></TableCell>
                            <TableCell>{entry.staff?.profiles?.full_name || "-"}</TableCell>
                            <TableCell>{entry.room || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No entries</Box>)}
                </CardContent>
              </Card>
            )}
          </Box>
        </TabsContent>

        <TabsContent value="teacher">
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
              <Label>Teacher ID</Label>
              <Input value={teacherId} onChange={(e) => setTeacherId(e.target.value)} placeholder="Enter teacher/staff ID..." />
            </Box>

            {teacherId && teacherLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100px' }}><CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>}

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
                            <TableCell sx={{ textTransform: 'capitalize' }}>{entry.day_of_week}</TableCell>
                            <TableCell>{entry.period_number}</TableCell>
                            <TableCell>{entry.start_time} - {entry.end_time}</TableCell>
                            <TableCell><Badge variant="outline">{entry.subjects?.name || "-"}</Badge></TableCell>
                            <TableCell>{entry.classes?.name || "-"}</TableCell>
                            <TableCell>{entry.room || "-"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No entries</Box>)}
                </CardContent>
              </Card>
            )}
          </Box>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
