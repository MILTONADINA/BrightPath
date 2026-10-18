import DescriptionIcon from "@mui/icons-material/Description";
import GavelIcon from "@mui/icons-material/Gavel";
import PeopleIcon from "@mui/icons-material/People";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';
import { ErrorState } from '@/components/shared/ErrorState';
import Box from "@mui/material/Box";

interface DisciplinaryStatsProps {
  stats: {
    totalIncidents: number;
    activeSanctions: number;
    pendingHearings: number;
  } | undefined;
  pendingReviewCount: number;
  isLoading: boolean;
  error?: unknown;
  retry?: () => void;
}

export function DisciplinaryStats({ stats, pendingReviewCount, isLoading, error, retry }: DisciplinaryStatsProps) {
  // INV-TRUTH-001: this branch must precede the cards; an outage is not four
  // legitimate zero measurements.
  if (error) {
    return <ErrorState error={error} title="Failed to load disciplinary totals" retry={retry} />;
  }
  if (isLoading) {
    return <LoadingSpinner />;
  }

  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Total Incidents
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalIncidents || 0}</Box>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Pending Review
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {pendingReviewCount}
            </Box>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Active Sanctions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <GavelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.activeSanctions || 0}</Box>
          </Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
            Upcoming Hearings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
            <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.pendingHearings || 0}</Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
