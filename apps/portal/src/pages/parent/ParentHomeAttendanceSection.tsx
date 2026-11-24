/**
 * Parent Home - Attendance Summary section (extracted from
 * ParentHomeDetailSections.tsx for file size compliance).
 *
 * G-04 / P-02: attendance is a `guardian` purpose projection. A learner whose
 * live purposes do not include it is NOT an attendance outage, so the section
 * says the relationship does not share it instead of painting an error state
 * (INV-TRUTH-001: an absent read is not a measured zero either).
 */
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  rate: number;
}

interface ParentHomeAttendanceSectionProps {
  attendanceSummary: AttendanceSummary | null;
  /** False when the learner's live purposes do not project attendance. */
  attendancePermitted?: boolean;
  effectiveChildId: string | null;
  onNavigate: (path: string) => void;
}

export function ParentHomeAttendanceSection({
  attendanceSummary,
  attendancePermitted = true,
  effectiveChildId,
  onNavigate,
}: ParentHomeAttendanceSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Attendance Summary</CardTitle>
        <CardDescription>This term attendance overview</CardDescription>
      </CardHeader>
      <CardContent>
        {!attendancePermitted ? (
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>Attendance is not shared with you</Box>
        ) : attendanceSummary ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.success.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{attendanceSummary.present}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Present</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.error.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{attendanceSummary.absent}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Absent</Box>
              </Box>
              <Box sx={{ textAlign: 'center', p: 2, borderRadius: '8px', bgcolor: (t) => alpha(t.palette.warning.main, 0.1) }}>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'warning.main' }}>{attendanceSummary.late}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Late</Box>
              </Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary.rate}%</Box>
            </Box>
            <Button
              variant="outline"
              sx={{ width: '100%' }}
              onClick={() => onNavigate(`/parent/child-attendance?child=${effectiveChildId}`)}
            >
              View Full Attendance History <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
            </Button>
          </Box>
        ) : (
          // INV-TRUTH-001: a rejected stats read must not paint a zeroed register.
          <Box sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>Attendance could not be loaded</Box>
        )}
      </CardContent>
    </Card>
  );
}
