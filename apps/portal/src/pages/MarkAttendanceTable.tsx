import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Box from "@mui/material/Box";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AttendanceDraft,
  AttendanceDraftStatus,
} from "./attendance-marking-guard";

interface Enrollment {
  student_id: string;
  students?: {
    admission_number?: string;
    profiles?: { full_name?: string };
  };
  class_sections?: { name?: string };
}

interface AttendanceTableProps {
  enrollments: Enrollment[];
  attendance: AttendanceDraft;
  onStatusChange: (studentId: string, status: AttendanceDraftStatus) => void;
  onRemarksChange: (studentId: string, remarks: string) => void;
}

// FR-004 / BP-UX-ATTENDANCE-RESEARCH-001: every per-learner control is a
// 48 CSS px minimum target. SelectTrigger sx lands on the FormControl wrapper,
// so the inner MUI input root and clickable select box are sized explicitly.
export const ATTENDANCE_TOUCH_TARGET_PX = 48;
const statusTriggerSx = {
  minHeight: ATTENDANCE_TOUCH_TARGET_PX,
  width: "100%",
  "& .MuiInputBase-root": { minHeight: ATTENDANCE_TOUCH_TARGET_PX },
  "& .MuiSelect-select": {
    minHeight: ATTENDANCE_TOUCH_TARGET_PX,
    boxSizing: "border-box",
  },
};
const remarksInputSx = {
  minHeight: ATTENDANCE_TOUCH_TARGET_PX,
  height: ATTENDANCE_TOUCH_TARGET_PX,
};
const statusLabelFor = (name: string) => `Attendance status for ${name}`;

const statusSelectOptions = [
  { value: "unmarked", label: "Not marked", icon: null },
  { value: "present", label: "Present", icon: <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> },
  { value: "absent", label: "Absent", icon: <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} /> },
  { value: "late", label: "Late", icon: <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} /> },
  { value: "excused", label: "Excused", icon: <CheckCircleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} /> },
];

export function AttendanceTable({ enrollments, attendance, onStatusChange, onRemarksChange }: AttendanceTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Student Attendance</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Desktop Table */}
        <Box sx={{ display: { xs: 'none', md: 'block' }, overflowX: 'auto' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ width: '60px' }}>#</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Admission No.</TableHead>
                <TableHead sx={{ width: '180px' }}>Status</TableHead>
                <TableHead>Remarks</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {enrollments.map((enrollment, index) => {
                const studentId = enrollment.student_id;
                const attendanceData = attendance[studentId] || { status: "unmarked", remarks: "" };
                const learnerName = enrollment.students?.profiles?.full_name || "N/A";
                return (
                  <TableRow key={studentId}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {learnerName}
                    </TableCell>
                    <TableCell>{enrollment.students?.admission_number}</TableCell>
                    <TableCell>
                      <Select value={attendanceData.status} onValueChange={(value) => onStatusChange(studentId, value as AttendanceDraftStatus)}>
                        <SelectTrigger aria-label={statusLabelFor(learnerName)} sx={statusTriggerSx}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {statusSelectOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                {opt.icon} {opt.label}
                              </Box>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Input
                        placeholder="Optional remarks..."
                        value={attendanceData.remarks}
                        onChange={(e) => onRemarksChange(studentId, e.target.value)}
                        aria-label={`Remarks for ${learnerName}`}
                        sx={remarksInputSx}
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>

        {/* Mobile Card Layout */}
        <Box sx={{ display: { xs: 'flex', md: 'none' }, flexDirection: 'column', gap: 2 }}>
          {enrollments.map((enrollment, index) => {
            const studentId = enrollment.student_id;
            const ad = attendance[studentId] || { status: "unmarked", remarks: "" };
            return (
              <Card key={studentId} sx={{ p: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{enrollment.students?.profiles?.full_name || "N/A"}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>#{enrollment.students?.admission_number}</Box>
                    </div>
                    <Box component="span" sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>#{index + 1}</Box>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label sx={{ fontSize: '0.875rem' }}>Status</Label>
                    <Select value={ad.status} onValueChange={(v) => onStatusChange(studentId, v as AttendanceDraftStatus)}>
                      <SelectTrigger aria-label={statusLabelFor(enrollment.students?.profiles?.full_name || "N/A")} sx={statusTriggerSx}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {statusSelectOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{opt.icon} {opt.label}</Box>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Box>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label sx={{ fontSize: '0.875rem' }}>Remarks (Optional)</Label>
                    <Input placeholder="Add remarks..." value={ad.remarks} onChange={(e) => onRemarksChange(studentId, e.target.value)} aria-label={`Remarks for ${enrollment.students?.profiles?.full_name || "N/A"}`} sx={remarksInputSx} />
                  </Box>
                </Box>
              </Card>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
}

interface AttendanceStatsProps {
  enrollmentCount: number;
  stats: { present: number; absent: number; late: number; excused: number };
}

export function AttendanceStatsCards({ enrollmentCount, stats }: AttendanceStatsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
      {[
        { label: "Total Students", value: enrollmentCount, color: undefined, icon: null },
        { label: "Present", value: stats.present, color: 'success.main', icon: <HowToRegIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> },
        { label: "Absent", value: stats.absent, color: 'error.main', icon: <PersonOffIcon sx={{ height: 16, width: 16, color: 'error.main' }} /> },
        { label: "Late", value: stats.late, color: 'warning.main', icon: <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} /> },
      ].map((stat) => (
        <Card key={stat.label}>
          <CardHeader sx={{ pb: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {stat.icon}
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{stat.label}</Box>
            </Box>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: stat.color }}>{stat.value}</Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
