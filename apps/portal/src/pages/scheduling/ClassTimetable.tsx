/**
 * Class Timetable
 * View timetable for a specific class
 */

import { useState } from "react";

import ScheduleIcon from "@mui/icons-material/Schedule";

import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassTimetable } from "@/hooks/queries/useLibraryTransport";

import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

// start_time/end_time are @db.Time values Prisma serializes as full ISO
// datetimes (e.g. "1970-01-01T08:00:00.000Z"); extract the wall-clock HH:mm
// without going through Date() to avoid a timezone shift. Plain "HH:MM"
// values pass through unchanged.
function fmtTime(t?: string | null): string {
  if (!t) return '';
  const m = t.match(/\d{2}:\d{2}/);
  return m ? m[0] : t;
}

// Mirrors the backend getClassSchedule() row (timetable_entries with nested
// includes). day_of_week is a lowercase day-NAME ('monday'..'sunday'); the
// subject lives on subjects.name and the teacher on staff.profiles.full_name.
interface TimetableEntry {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string | null;
  subjects?: { name?: string | null } | null;
  staff?: { profiles?: { full_name?: string | null } | null } | null;
}

export default function ClassTimetable() {

  const [classId, setClassId] = useState("");
  
  const { data: timetable, isLoading, error, refetch } = useClassTimetable(classId);

  const typedTimetable = (timetable || []) as unknown as TimetableEntry[];
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  // INV-TRUTH-001: a failed timetable read is unavailable, not five empty days.
  if (error) return <ErrorState error={error} retry={() => { if (classId) void refetch(); }} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Class Timetable" description="View class schedules" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Class ID</Label>
        <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view timetable..." />
      </Box>

      {classId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>
      )}

      {classId && !isLoading && (
        <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {days.map(day => {
            const dayEntries = typedTimetable.filter(e => e.day_of_week === day.toLowerCase());
            return (
              <Card key={day}>
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{day}</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {dayEntries.length > 0 ? dayEntries
                    .sort((a, b) => fmtTime(a.start_time).localeCompare(fmtTime(b.start_time)))
                    .map(entry => {
                      const subjectName = entry.subjects?.name ?? '—';
                      const teacherName = entry.staff?.profiles?.full_name ?? '';
                      return (
                        <Box key={entry.id} sx={{ p: 1, bgcolor: 'action.hover', borderRadius: '8px', fontSize: '0.875rem' }}>
                          <Box sx={{ fontWeight: 500 }}>{subjectName}</Box>
                          <Box sx={{ color: 'text.secondary' }}>{fmtTime(entry.start_time)} - {fmtTime(entry.end_time)}</Box>
                          {teacherName && <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{teacherName}</Box>}
                          {entry.room && <Badge variant="outline" sx={{ mt: 0.5 }}>{entry.room}</Badge>}
                        </Box>
                      );
                    }) : (<Box sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem', py: 2 }}>No classes</Box>)}
                </CardContent>
              </Card>
            );
          })}
        </Box>
      )}

      {!classId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <ScheduleIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Class ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter a class ID above to view its timetable.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
