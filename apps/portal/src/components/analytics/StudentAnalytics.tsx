import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import SchoolIcon from "@mui/icons-material/School";
import { StudentAtRiskCard } from "./StudentAtRiskCard";
import { StudentEngagementCard } from "./StudentEngagementCard";
import { ClassComparisonCard } from "./ClassComparisonCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function StudentAnalytics() {
  // `data` used to be destructured away: the overview WAS fetched and thrown
  // out while four literals — 850 students, +12, 23, 5, 94.2% — were rendered
  // in its place, so every school saw the same invented intake.
  const { data, isLoading, error } = useAdvancedAnalytics();
  const overview = data?.overview;
  const show = (value: number | null | undefined) =>
    value === null || value === undefined ? "—" : value.toLocaleString();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load student analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Overview Stats */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{show(overview?.totalStudents)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              Currently enrolled
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>New Enrollments</CardTitle>
            <PersonAddIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{show(overview?.newEnrollments)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              This month
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Withdrawals</CardTitle>
            <PersonRemoveIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{show(overview?.withdrawals)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              This month
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Graduation Rate</CardTitle>
            <SchoolIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>
              {overview?.graduationRate === null || overview?.graduationRate === undefined
                ? "—"
                : `${overview.graduationRate}%`}
            </Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              {overview?.completedCohort
                ? `of ${overview.completedCohort} who left in the last 12 months`
                : "No cohort has completed yet"}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Detailed Analytics */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
        <StudentAtRiskCard />
        <StudentEngagementCard />
      </Box>

      {/* Class Comparison */}
      <ClassComparisonCard />
    </Box>
  );
}
