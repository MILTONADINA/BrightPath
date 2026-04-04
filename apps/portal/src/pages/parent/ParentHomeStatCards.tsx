/**
 * Parent Home Dashboard - Key Metric Cards
 * Extracted from ParentHome.tsx for file size compliance
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import ChatIcon from "@mui/icons-material/Chat";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";
import Box from "@mui/material/Box";

interface ParentHomeStatCardsProps {
  feeSummary: { totalOwed: number; totalPaid: number; balance: number; invoices: unknown[] };
  academicPerformance: { average: number; grade: string; termName?: string } | null | undefined;
  attendanceSummary: { present: number; absent: number; late: number; rate: number };
  unreadCount: number;
  onNavigate: (path: string) => void;
}

export function ParentHomeStatCards({
  feeSummary,
  academicPerformance,
  attendanceSummary,
  unreadCount,
  onNavigate,
}: ParentHomeStatCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => onNavigate("/parent/child-fees")}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Fee Summary</CardTitle>
          <AttachMoneyIcon className={`h-5 w-5 ${feeSummary && feeSummary.balance > 0 ? "text-destructive" : "text-success"}`} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {formatCurrency(feeSummary?.balance || 0)}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            {feeSummary && feeSummary.balance === 0 ? "Fully paid" : "Outstanding balance"}
          </Box>
        </CardContent>
      </Card>

      <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => onNavigate("/parent/child-grades")}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Academic Performance</CardTitle>
          <TrendingUpIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          {academicPerformance ? (
            <>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {academicPerformance.average}%
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Grade: {academicPerformance.grade}
              </Box>
            </>
          ) : (
            <>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>N/A</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>No grades available yet</Box>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => onNavigate("/parent/child-attendance")}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Attendance</CardTitle>
          <AssignmentTurnedInIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{attendanceSummary?.rate || 0}%</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
            Present: {attendanceSummary?.present || 0} | Absent: {attendanceSummary?.absent || 0}
          </Box>
        </CardContent>
      </Card>

      <Card className="hover:bg-accent/50" sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms' }} onClick={() => onNavigate("/parent/messages")}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Unread Messages</CardTitle>
          <ChatIcon className="text-accent" sx={{ height: 20, width: 20 }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
            {unreadCount}
          </Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>Recent communications</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
