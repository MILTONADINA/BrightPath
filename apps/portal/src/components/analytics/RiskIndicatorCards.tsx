/**
 * Risk Indicator Cards
 * Displays overview stats cards for the risk dashboard
 */

import Box from "@mui/material/Box";
import PeopleIcon from "@mui/icons-material/People";
import NotificationsIcon from "@mui/icons-material/Notifications";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface RiskStats {
  totalStudents: number;
  criticalRisk: number;
  highRisk: number;
  moderateRisk: number;
  activeAlerts: number;
  unacknowledgedAlerts?: number;
}

interface RiskIndicatorCardsProps {
  stats: RiskStats | undefined;
  isLoading: boolean;
}

export function RiskIndicatorCards({ stats, isLoading }: RiskIndicatorCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { lg: 'repeat(5, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
            Total Students
          </CardTitle>
          <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton sx={{ height: 32, width: 64 }} />
          ) : (
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.totalStudents || 0}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card className="border-red-200 dark:bg-red-950/20" sx={{ bgcolor: 'error.light' }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle className="dark:text-red-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'error.main' }}>
            Critical Risk
          </CardTitle>
          <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton sx={{ height: 32, width: 64 }} />
          ) : (
            <Box className="dark:text-red-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.700' }}>
              {stats?.criticalRisk || 0}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card className="border-orange-200 dark:bg-orange-950/20" sx={{ bgcolor: 'warning.light' }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle className="dark:text-orange-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>
            High Risk
          </CardTitle>
          <TrendingDownIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton sx={{ height: 32, width: 64 }} />
          ) : (
            <Box className="dark:text-orange-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.700' }}>
              {stats?.highRisk || 0}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card className="border-yellow-200 dark:bg-yellow-950/20" sx={{ bgcolor: 'warning.light' }}>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle className="dark:text-yellow-400" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'warning.main' }}>
            Moderate Risk
          </CardTitle>
          <TrendingUpIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton sx={{ height: 32, width: 64 }} />
          ) : (
            <Box className="dark:text-yellow-400" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.700' }}>
              {stats?.moderateRisk || 0}
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alerts</CardTitle>
          <NotificationsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton sx={{ height: 32, width: 64 }} />
          ) : (
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {stats?.activeAlerts || 0}
            </Box>
          )}
          {stats?.unacknowledgedAlerts ? (
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {stats.unacknowledgedAlerts} unacknowledged
            </Box>
          ) : null}
        </CardContent>
      </Card>
    </Box>
  );
}
