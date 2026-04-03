/**
 * Owner Dashboard stats cards - organization overview and network metrics
 * Extracted from OwnerDashboard page
 */

import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface OwnerOverviewCardProps {
  organizationName: string;
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  subscriptionName: string;
  renewalDate: string | null;
}

export function OwnerOverviewCard({
  organizationName,
  totalSchools,
  totalStudents,
  totalStaff,
  subscriptionName,
  renewalDate,
}: OwnerOverviewCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization Overview</CardTitle>
        <CardDescription>{organizationName}</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Schools</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalSchools}</Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Students</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStudents}</Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Staff</Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalStaff}</Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Subscription</Box>
            <Badge variant="outline" sx={{ mt: 0.5 }}>{subscriptionName}</Badge>
            {renewalDate && (
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Renews: {new Date(renewalDate).toLocaleDateString()}
              </Box>
            )}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

interface NetworkMetricsCardProps {
  recentEnrollments: number;
  collectionRates: Array<{ schoolId: string; schoolName: string; rate: number }>;
  onViewAnalytics: () => void;
}

export function NetworkMetricsCard({
  recentEnrollments,
  collectionRates,
  onViewAnalytics,
}: NetworkMetricsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Network-Wide Metrics</CardTitle>
        <CardDescription>Aggregated analytics across all schools</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
              Recent Enrollments (Last 3 Months)
            </Box>
            <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {recentEnrollments}
            </Box>
          </Box>
          <Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1 }}>
              Fee Collection Rates
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {collectionRates.slice(0, 3).map((rate) => (
                <Box
                  key={rate.schoolId}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{rate.schoolName}</Box>
                  <Badge variant="outline">{rate.rate}%</Badge>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <Button variant="outline" sx={{ width: '100%', mt: 2 }} onClick={onViewAnalytics}>
          View Network Analytics <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}
