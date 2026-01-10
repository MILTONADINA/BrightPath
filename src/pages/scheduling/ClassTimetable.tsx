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

interface TimetableEntry { id: string; day: string; start_time: string; end_time: string; subject_name: string; teacher_name?: string; room?: string; }

export default function ClassTimetable() {
  const { t } = useTranslation('pages');
  const [classId, setClassId] = useState("");
  
  const { data: timetable, isLoading, error: timetableError } = useClassTimetable(classId);

  const typedTimetable = (timetable || []) as unknown as TimetableEntry[];
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

  return (
    <div className="space-y-6">
      <PageHeader title="Class Timetable" description="View class schedules" />

      <div className="space-y-2 max-w-md">
        <Label>Class ID</Label>
        <Input value={classId} onChange={(e) => setClassId(e.target.value)} placeholder="Enter class ID to view timetable..." />
      </div>

      {classId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {classId && !isLoading && (
        <div className="grid gap-4 md:grid-cols-5">
          {days.map(day => {
            const dayEntries = typedTimetable.filter(e => e.day === day);
            return (
              <Card key={day}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">{day}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {dayEntries.length > 0 ? dayEntries
                    .sort((a, b) => a.start_time.localeCompare(b.start_time))
                    .map(entry => (
                      <div key={entry.id} className="p-2 bg-muted rounded-lg text-sm">
                        <div className="font-medium">{entry.subject_name}</div>
                        <div className="text-muted-foreground">{entry.start_time} - {entry.end_time}</div>
                        {entry.teacher_name && <div className="text-xs text-muted-foreground">{entry.teacher_name}</div>}
                        {entry.room && <Badge variant="outline" className="mt-1">{entry.room}</Badge>}
                      </div>
                    )) : (<div className="text-center text-muted-foreground text-sm py-4">No classes</div>)}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {!classId && (
        <Card>
          <CardContent className="py-12 text-center">
            <ScheduleIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Class ID</h3>
            <p className="text-muted-foreground">Enter a class ID above to view its timetable.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
