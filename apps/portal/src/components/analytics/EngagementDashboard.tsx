import LoginIcon from '@mui/icons-material/Login';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import TimelineIcon from '@mui/icons-material/Timeline';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import Box from '@mui/material/Box';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/shared/ErrorState';
import { useEngagementMetrics } from '@/hooks/useOnboardingAnalytics';
import { formatNumber } from '@/lib/utils/time';

interface EngagementDashboardProps {
  /** Retained for caller compatibility; the server states its own fixed period. */
  days?: number;
}

export function EngagementDashboard({ days = 30 }: EngagementDashboardProps) {
  const { data, isLoading, error, refetch } = useEngagementMetrics(days);

  if (isLoading) {
    return (
      <Card>
        <CardContent sx={{ p: 6, textAlign: 'center' }}>
          <Box sx={{ height: 32, width: 32, border: 4, borderColor: 'primary.main', borderTop: '4px solid transparent', borderRadius: '50%', mx: 'auto', animation: 'spin 1s linear infinite' }} />
          <Box component="p" sx={{ mt: 2, color: 'text.secondary' }}>Loading engagement data...</Box>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return <ErrorState error={error ?? new Error('Engagement summary unavailable')} retry={() => void refetch()} />;
  }

  const totalEvents = data.logins + data.assignmentSubmissions;
  const metrics = [
    { label: 'Login events', value: formatNumber(data.logins), icon: LoginIcon },
    { label: 'Assignment submissions', value: formatNumber(data.assignmentSubmissions), icon: AssignmentTurnedInIcon },
    { label: 'Tracked events', value: formatNumber(totalEvents), icon: TimelineIcon },
    { label: 'Reporting window', value: data.period, icon: AccessTimeIcon },
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
      {metrics.map((metric) => (
        <Card key={metric.label}>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{metric.label}</CardTitle>
            <metric.icon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metric.value}</Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
}
