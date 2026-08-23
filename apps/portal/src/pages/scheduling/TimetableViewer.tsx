/**
 * Timetable Viewer
 * View class and teacher timetables
 */

import { useState } from "react";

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

import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

interface TimetableEntry { id: string; day_of_week: string; period_number: number; start_time: string; end_time: string; room?: string | null; subjects?: { name: string; code: string } | null; class_sections?: { id?: string; name?: string; grade_levels?: { name: string } | null } | null; staff?: { profiles?: { full_name: string } | null } | null; }

// Saturday/Sunday are included because the table below renders EVERY fetched
// entry regardless of day; a six-day timetable used to sort at indexOf === -1
// (ahead of Monday) while the "Days" card still claimed a flat 5.
const DAY_ORDER = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

// The two right-hand summary cards must be MEASURED from the fetched rows, never
// asserted. `Math.max(...[], 0) || 8` printed "8 periods" for an empty timetable
// (0 is falsy), and the Days card was the literal 5 — both sat in the same grid
// as two genuinely counted figures, so a reader had no way to tell them apart.
function distinctDayCount(entries: TimetableEntry[]): number {
  return new Set(
    entries.map((e) => e.day_of_week?.toLowerCase()).filter(Boolean)
  ).size;
}

function maxPeriod(entries: TimetableEntry[]): number {
  return entries.reduce((max, e) => Math.max(max, e.period_number || 0), 0);
}

// @db.Time values may arrive as a raw ISO datetime; extract HH:mm for display.
function fmtTime(t?: string | null): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

export default function TimetableViewer() {
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");

  const { data: classEntries, isLoading: classLoading, error: classError, refetch: refetchClass } = useTimetableSlots(classId || undefined);
  const { data: teacherEntries, isLoading: teacherLoading, error: teacherError, refetch: refetchTeacher } = useTimetableSlots(undefined, teacherId || undefined);

  const typedClassEntries = (classEntries || []) as TimetableEntry[];
  const typedTeacherEntries = (teacherEntries || []) as TimetableEntry[];

  const sortEntries = (entries: TimetableEntry[]) => {
    return [...entries].sort((a, b) => {
      const dayDiff = DAY_ORDER.indexOf(a.day_of_week?.toLowerCase() || "") - DAY_ORDER.indexOf(b.day_of_week?.toLowerCase() || "");
      if (dayDiff !== 0) return dayDiff;
      return (a.period_number || 0) - (b.period_number || 0);
    });
  };

  const readError = classError || teacherError;
  // INV-TRUTH-001: failed timetable reads cannot become zero class/teacher entries.
  if (readError) return <ErrorState error={readError} retry={() => { if (classId) void refetchClass(); if (teacherId) void refetchTeacher(); }} />;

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedClassEntries.length ? distinctDayCount(typedClassEntries) : '\u2014'}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Periods</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedClassEntries.length ? maxPeriod(typedClassEntries) : '\u2014'}</Box></CardContent>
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

            {classId && classLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100px' }}><CircularProgress size={24} sx={{ color: 'primary.main' }} /></Box>}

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
                            <TableCell>{fmtTime(entry.start_time)} - {fmtTime(entry.end_time)}</TableCell>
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

            {teacherId && teacherLoading && <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100px' }}><CircularProgress size={24} sx={{ color: 'primary.main' }} /></Box>}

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
                            <TableCell>{fmtTime(entry.start_time)} - {fmtTime(entry.end_time)}</TableCell>
                            <TableCell><Badge variant="outline">{entry.subjects?.name || "-"}</Badge></TableCell>
                            <TableCell>{entry.class_sections?.name || "-"}</TableCell>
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
