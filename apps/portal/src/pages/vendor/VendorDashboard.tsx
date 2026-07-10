/**
 * Vendor Dashboard
 * Financial metrics for platform vendor role
 * Shows revenue, subscriptions, and growth - NO access to student/school data
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import PeopleIcon from "@mui/icons-material/People";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { formatCurrency } from "@/lib/utils";
import { useVendorMetrics } from "@/hooks/useVendor";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

export default function VendorDashboard() {
  const { data: metrics, isLoading, error } = useVendorMetrics();

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <PageHeader
          title="Vendor Dashboard"
          description="Platform financial overview"
        />
        <Card sx={{ mt: 3 }}>
          <CardContent sx={{ py: 4, textAlign: 'center', color: 'text.secondary' }}>
            Failed to load metrics. Please try again.
          </CardContent>
        </Card>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
      <PageHeader
        title="Vendor Dashboard"
        description="Platform financial overview and subscription metrics"
      />

      {/* Key Metrics */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Monthly Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.monthlyRecurringRevenue || 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center' }}>
              <TrendingUpIcon sx={{ height: 12, width: 12, mr: 0.5, color: 'success.main' }} />
              +{metrics?.growthRate ?? 0}% from last month
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Active Tenants</CardTitle>
            <BusinessIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{metrics?.activeTenants || 0}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              of {metrics?.totalTenants || 0} total tenants
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Churn Rate</CardTitle>
            <TrendingDownIcon sx={{ height: 20, width: 20, color: 'warning.dark' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{(metrics?.churnRate || 0).toFixed(1)}%</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              {metrics?.churnRate && metrics.churnRate < 5 ? "Healthy retention" : "Needs attention"}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>Avg Revenue/Tenant</CardTitle>
            <CreditCardIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {formatCurrency(metrics?.activeTenants ? (metrics.monthlyRecurringRevenue / metrics.activeTenants) : 0)}
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>per month</Box>
          </CardContent>
        </Card>
      </Box>

      {/* Security Notice */}
      <Card sx={{ borderColor: 'info.light', bgcolor: (t) => alpha(t.palette.info.main, 0.06) }}>
        <CardContent sx={{ py: 2 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 16, width: 16 }} />
            <span>
              <strong>Data Privacy:</strong> As vendor, you only have access to aggregated financial metrics.
              Individual school, student, or grade data is not accessible from this dashboard.
            </span>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
