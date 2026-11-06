/**
 * Principal Dashboard stats grid - key metric cards
 * Extracted from PrincipalDashboard page
 */

import Box from "@mui/material/Box";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { onActivate } from "@/lib/a11y/activate";

interface PrincipalStatsGridProps {
  totalStudents: number;
  totalStaff: number;
  feeCollectionRate: number; // justified: dimensionless collection percentage, not a monetary fee value.
  /** null = the attendance read failed; render as unavailable, never as 0%. */
  attendanceRate: number | null;
  attendancePresent: number | null;
  attendanceAbsent: number | null;
  /** INV-TENANCY-020: true when this role may not read school-wide attendance; shown as leadership-only, not as an error. */
  attendanceRestricted?: boolean;
  pendingCount: number | null;
  onNavigate: (path: string) => void;
}

export function PrincipalStatsGrid({
  totalStudents,
  totalStaff,
  feeCollectionRate,
  attendanceRate,
  attendancePresent,
  attendanceAbsent,
  attendanceRestricted = false,
  pendingCount,
  onNavigate,
}: PrincipalStatsGridProps) {
  const cardSx = { cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { bgcolor: 'action.hover' } };

  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card sx={cardSx} role="button" tabIndex={0} onClick={() => onNavigate("/students")} onKeyDown={onActivate(() => onNavigate("/students"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Students</CardTitle>
          <PeopleIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStudents}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Enrolled this year</Box>
        </CardContent>
      </Card>

      <Card sx={cardSx} role="button" tabIndex={0} onClick={() => onNavigate("/staff")} onKeyDown={onActivate(() => onNavigate("/staff"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Total Staff</CardTitle>
          <SchoolIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStaff}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Active employees</Box>
        </CardContent>
      </Card>

      <Card sx={cardSx} role="button" tabIndex={0} onClick={() => onNavigate("/finance/dashboard")} onKeyDown={onActivate(() => onNavigate("/finance/dashboard"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Fee Collection</CardTitle>
          <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{feeCollectionRate.toFixed(0)}%</Box>
          <Progress value={feeCollectionRate} sx={{ mt: 1, height: 8 }} />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>This term</Box>
        </CardContent>
      </Card>

      <Card sx={cardSx} role="button" tabIndex={0} onClick={() => onNavigate("/attendance/tracker")} onKeyDown={onActivate(() => onNavigate("/attendance/tracker"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Today's Attendance</CardTitle>
          <TrendingUpIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {attendanceRestricted ? "Leadership only" : attendanceRate === null ? "Unavailable" : `${attendanceRate.toFixed(0)}%`}
          </Box>
          {attendanceRestricted ? (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>School-wide figures are for school leadership</Box>
          ) : attendanceRate === null ? (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>Unable to load</Box>
          ) : (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {attendancePresent ?? 0} present, {attendanceAbsent ?? 0} absent
            </Box>
          )}
        </CardContent>
      </Card>

      <Card sx={cardSx} role="button" tabIndex={0} onClick={() => onNavigate("/principal/approvals")} onKeyDown={onActivate(() => onNavigate("/principal/approvals"))}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Pending Actions</CardTitle>
          <ErrorIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{pendingCount ?? "Unavailable"}</Box>
          {pendingCount !== null && pendingCount > 0 && (
            <Badge variant="destructive" sx={{ mt: 1 }}>Needs attention</Badge>
          )}
          {pendingCount === 0 && (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>All clear</Box>
          )}
          {pendingCount === null && (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>Unable to load</Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
