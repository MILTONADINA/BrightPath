import PeopleIcon from "@mui/icons-material/People";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface UsageQuotasStatsCardsProps {
  totalTenants: number;
  tenantsNearLimit: number;
  planTiersCount: number;
}

export function UsageQuotasStatsCards({ totalTenants, tenantsNearLimit, planTiersCount }: UsageQuotasStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
          <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalTenants}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Near Limit</CardTitle>
          <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{tenantsNearLimit}</Box>
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>&gt;80% usage</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Plan Tiers</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{planTiersCount}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
