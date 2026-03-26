import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import HowToRegIcon from "@mui/icons-material/HowToReg";
import PersonOffIcon from "@mui/icons-material/PersonOff";
import WarningIcon from "@mui/icons-material/Warning";
import { TrendChart } from "./TrendChart";
import { AttendanceStatsCard } from "./AttendanceStatsCard";
import { AttendanceAlertsCard } from "./AttendanceAlertsCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function AttendanceAnalytics() {
  const { isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load attendance analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Overview Stats */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Overall Attendance</CardTitle>
            <HowToRegIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>92.3%</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              +1.2% from last week
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Absent Today</CardTitle>
            <PersonOffIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>23</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Out of 850 students
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Late Arrivals</CardTitle>
            <AccessTimeIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>15</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              -5 from yesterday
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Chronic Absence</CardTitle>
            <WarningIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>8</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Students below 80%
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Charts */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
        <TrendChart
          title="Weekly Attendance Trend"
          data={[
            { month: "Mon", value: 93 },
            { month: "Tue", value: 91 },
            { month: "Wed", value: 94 },
            { month: "Thu", value: 92 },
            { month: "Fri", value: 89 },
          ]}
        />
        <AttendanceStatsCard />
      </Box>

      {/* Alerts */}
      <AttendanceAlertsCard />
    </Box>
  );
}
