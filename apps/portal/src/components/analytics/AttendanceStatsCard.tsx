import React from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  fetchAttendanceBreakdown,
  type AttendanceBreakdownSlice,
} from "@/lib/api/analytics";
import { useHasSchoolWideAttendanceRole } from "@/hooks/useSchoolWideAttendanceAccess";

// Bar colour per attendance status, keyed off the backend status value so the
// labels themselves come from the live aggregate.
const STATUS_COLORS: Record<string, string> = {
  present: "bg-green-500",
  absent: "bg-red-500",
  late: "bg-yellow-500",
};

export const AttendanceStatsCard = React.memo(function AttendanceStatsCard() {
  // INV-TENANCY-020: the school breakdown is leadership-only; other roles never issue it.
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["analytics", "attendance-breakdown"],
    queryFn: fetchAttendanceBreakdown,
    staleTime: 60_000,
    enabled: hasSchoolWideRole,
  });

  const slices: AttendanceBreakdownSlice[] = data?.slices ?? [];
  const hasData = (data?.total ?? 0) > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Attendance Breakdown</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={24} aria-label="Loading attendance breakdown" />
          </Box>
        ) : isError ? (
          <Alert variant="destructive">
            <AlertDescription>Unable to load attendance breakdown.</AlertDescription>
          </Alert>
        ) : !hasData ? (
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', py: 2 }}>
            No attendance has been recorded yet.
          </Box>
        ) : (
          slices.map((stat) => (
            <Box key={stat.status} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
                <Box component="span" sx={{ fontWeight: 500 }}>{stat.label}</Box>
                <Box component="span" sx={{ fontWeight: 700, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{stat.percentage}%</Box>
              </Box>
              <Progress value={stat.percentage} className={STATUS_COLORS[stat.status]} sx={{ height: { md: 8 } }} />
            </Box>
          ))
        )}
      </CardContent>
    </Card>
  );
});
