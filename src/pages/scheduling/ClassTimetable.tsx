/**
 * Class Timetable
 * View timetable for a specific class
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import ScheduleIcon from "@mui/icons-material/Schedule";
import ClassIcon from "@mui/icons-material/Class";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useClassTimetable } from "@/hooks/queries/useLibraryTransport";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface TimetableEntry { id: string; day: string; start_time: string; end_time: string; subject_name: string; teacher_name?: string; room?: string; }

export default function ClassTimetable() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  
  const { data: timetable, isLoading, error: timetableError } = useClassTimetable(classId);

  const typedTimetable = (timetable || []) as unknown as TimetableEntry[];
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Class Timetable" description="View class schedules" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Class ID</Label>
        <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view timetable..." />
      </Box>

      {classId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {classId && !isLoading && (
        <Box sx={{ gridTemplateColumns: { md: 'repeat(5, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {days.map(day => {
            const dayEntries = typedTimetable.filter(e => e.day === day);
            return (
              <Card key={day}>
                <CardHeader sx={{ pb: 1 }}>
                  <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{day}</CardTitle>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {dayEntries.length > 0 ? dayEntries
                    .sort((a, b) => a.start_time.localeCompare(b.start_time))
                    .map(entry => (
                      <Box key={entry.id} sx={{ p: 1, bgcolor: 'action.hover', borderRadius: '8px', fontSize: '0.875rem' }}>
                        <Box sx={{ fontWeight: 500 }}>{entry.subject_name}</Box>
                        <Box sx={{ color: 'text.secondary' }}>{entry.start_time} - {entry.end_time}</Box>
                        {entry.teacher_name && <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{entry.teacher_name}</Box>}
                        {entry.room && <Badge variant="outline" sx={{ mt: 0.5 }}>{entry.room}</Badge>}
                      </Box>
                    )) : (<Box sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem', py: 2 }}>No classes</Box>)}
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
