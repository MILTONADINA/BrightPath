import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@/lib/utils";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchNetworkDashboardStats, fetchOwnerInstitutions } from "@/lib/api/owner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Box from "@mui/material/Box";

export default function NetworkDashboard() {
  const { formatCurrency: formatTenantMoney } = useTenantConfig();
  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
    refetch: refetchStats,
  } = useQuery({
    queryKey: ["owner-stats"],
    queryFn: () => fetchNetworkDashboardStats(),
    retry: 1,
    retryDelay: 0,
    staleTime: 30000,
  });

  // The dashboard stats object carries no per-institution list, so the
  // Institutions card (and the "Total Institutions" count) come from the
  // dedicated /owner/institutions endpoint.
  const {
    data: institutions,
    isLoading: institutionsLoading,
    error: institutionsError,
    refetch: refetchInstitutions,
  } = useQuery({
    queryKey: ["owner-institutions"],
    queryFn: () => fetchOwnerInstitutions(),
    retry: 1,
    retryDelay: 0,
    staleTime: 30000,
  });

  // Show header immediately even while loading to prevent test flakiness
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Owner Console</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Manage your network of institutions
        </Box>
      </div>

      {statsLoading && (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} sx={{ height: 128 }} />
          ))}
        </Box>
      )}

      {statsError && (
        <Box role="alert" sx={{ color: 'error.main' }}>
          <Box component="p" sx={{ mb: 1 }}>
            Error loading dashboard data. Please try again.
          </Box>
          <Button variant="outline" onClick={() => { void refetchStats(); }}>
            Retry dashboard data
          </Button>
        </Box>
      )}

      {!statsLoading && !statsError && (
        <>
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Institutions</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            {institutionsLoading ? (
              <Skeleton sx={{ height: 32 }} />
            ) : (
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {institutionsError ? "Unavailable" : institutions?.length}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Students</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.total_students ?? 0}</Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Revenue</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
              {/* Was a literal "$" over a sum the backend took across every
                  denomination the tenant bills in. The aggregate is now
                  narrowed to one currency and names it; with no unit stated we
                  fall back to the tenant's own formatter, never a symbol. */}
              {stats?.currency
                ? formatCurrency(stats.total_revenue ?? "0.00", stats.currency)
                : formatTenantMoney(stats?.total_revenue ?? "0.00")}
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Collection Rate</CardTitle>
            <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.collection_rate ?? 0}%</Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Institutions</CardTitle>
        </CardHeader>
        <CardContent>
          {institutionsLoading ? (
            <Box role="status">Loading institution data...</Box>
          ) : institutionsError ? (
            <Box
              role="alert"
              sx={{ borderRadius: 1, bgcolor: 'error.light', p: 1.5 }}
            >
              <Box component="p" sx={{ mb: 1 }}>
                Institution data is unavailable. The total cannot be verified.
              </Box>
              <Button
                variant="outline"
                onClick={() => { void refetchInstitutions(); }}
              >
                Retry institution data
              </Button>
            </Box>
          ) : institutions?.length === 0 ? (
            <Box sx={{ color: 'text.secondary' }}>No institutions found.</Box>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {institutions?.map((inst) => (
              <Box
                data-testid="institution-row"
                key={inst.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box component="span" sx={{ fontWeight: 500 }}>{inst.name}</Box>
                <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            ))}
            </Box>
          )}
        </CardContent>
      </Card>
        </>
      )}
    </Box>
  );
}
