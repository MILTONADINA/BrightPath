import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useEffect, useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClassSections } from "@/hooks/useAcademicData";
import { useNavigate } from "react-router-dom";
import type { ClassSectionWithProgram } from "@/types/database";
import { toast } from "sonner";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

export function MarkAttendanceTab() {
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [sessionType, setSessionType] = useState<string>("daily");

  useEffect(() => {
    if (!configLoading && !selectedDate) {
      // INV-TIME-001: attendance_records.date is @db.Date. Wait for the
      // canonical tenant zone instead of freezing the UTC day at mount.
      setSelectedDate(tenantToday(locale.timezone));
    }
  }, [configLoading, locale.timezone, selectedDate]);

  const { data: classSections, isLoading, isError, refetch } = useClassSections();
  const navigate = useNavigate();

  const handleStartAttendance = () => {
    if (!selectedClass) {
      toast.error("Please select a class");
      return;
    }

    void navigate(
      `/attendance/mark/${selectedClass}?date=${selectedDate}&type=${sessionType}`
    ); // navigate result is handled by the router
  };

  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Mark Attendance</CardTitle>
        <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>
          Select a class and date to begin marking attendance
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2.5 }, p: { md: 3 } }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="class">Class *</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger id="class">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classSections?.map((section: ClassSectionWithProgram) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="date">Date *</Label>
            <Box sx={{ position: 'relative' }}>
              <Box
                component="input"
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Attendance date"
                sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: '1px solid', borderColor: 'divider', bgcolor: 'background.default', pl: 1.5, pr: 1.5, pt: 1, pb: 1, fontSize: '0.875rem' }}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="type">Session Type</Label>
            <Select value={sessionType} onValueChange={setSessionType}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily Register</SelectItem>
                <SelectItem value="lesson">Lesson/Period</SelectItem>
                <SelectItem value="event">Event</SelectItem>
              </SelectContent>
            </Select>
          </Box>
        </Box>

        <Button onClick={handleStartAttendance} disabled={configLoading} size="lg" sx={{ width: { md: 'auto' } }}>
          <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Start Attendance
        </Button>

        {isLoading || configLoading ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary', borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
            <CircularProgress size={24} />
            <Box component="p" sx={{ mt: 1 }}>Loading classes…</Box>
          </Box>
        ) : isError ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'error.main', borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'error.light' }}>
            <Box component="p">Couldn&apos;t load classes. Please try again.</Box>
            <Button variant="outline" size="sm" sx={{ mt: 1.5 }} onClick={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }}>Retry</Button>
          </Box>
        ) : !classSections || classSections.length === 0 ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary', borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
            <Box component="p">No classes found. Create classes in Academic Setup first.</Box>
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
}
