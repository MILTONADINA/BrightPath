import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { TrendChart } from "./TrendChart";
import { FeeCollectionCard } from "./FeeCollectionCard";
import { InvoiceSummaryCard } from "./InvoiceSummaryCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatCurrency } from "@/lib/utils";
import { PlanGate } from "@/components/auth/PlanGate";

export function FinancialAnalytics() {
  const { isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load financial analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <PlanGate featureKey="advanced_analytics">
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Overview Stats */}
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Total Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{formatCurrency(4250000)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              +12.5% from last term
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Collection Rate</CardTitle>
            <TrendingUpIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>87.3%</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              +3.2% from last month
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Outstanding</CardTitle>
            <ErrorIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{formatCurrency(620000)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              156 pending invoices
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: { md: 1 }, p: { md: 3 } }}>
            <CardTitle sx={{ fontSize: { md: '0.875rem' }, fontWeight: 500 }}>Paid This Month</CardTitle>
            <CheckCircleIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent sx={{ p: { md: 3 } }}>
            <Box sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700 }}>{formatCurrency(890000)}</Box>
            <Box component="p" sx={{ fontSize: { xs: '0.875rem', sm: '0.75rem' }, color: 'text.secondary', mt: { xs: 1, sm: 0.5 } }}>
              234 transactions
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Charts */}
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5 }, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' } }}>
        <TrendChart
          title="Monthly Revenue Trend"
          data={[
            { month: "Jan", value: 850000 },
            { month: "Feb", value: 920000 },
            { month: "Mar", value: 880000 },
            { month: "Apr", value: 890000 },
          ]}
        />
        <FeeCollectionCard />
      </Box>

        {/* Detailed Analytics */}
        <InvoiceSummaryCard />
      </Box>
    </PlanGate>
  );
}
