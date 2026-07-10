import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { fetchNetworkDashboardStats, fetchOwnerInstitutions } from "@/lib/api/owner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import Box from "@mui/material/Box";

export default function NetworkDashboard() {
  const { data: stats, isLoading: statsLoading, error } = useQuery({
    queryKey: ["owner-stats"],
    queryFn: () => fetchNetworkDashboardStats(),
    retry: 1,
    staleTime: 30000,
  });

  // The dashboard stats object carries no per-institution list, so the
  // Institutions card (and the "Total Institutions" count) come from the
  // dedicated /owner/institutions endpoint.
  const { data: institutionsData, isLoading: institutionsLoading } = useQuery({
    queryKey: ["owner-institutions"],
    queryFn: () => fetchOwnerInstitutions(),
    retry: 1,
    staleTime: 30000,
  });
  const institutions = institutionsData ?? [];
  const isLoading = statsLoading || institutionsLoading;

  // Show header immediately even while loading to prevent test flakiness
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Owner Console</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Manage your network of institutions
        </Box>
      </div>

      {isLoading && (
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} sx={{ height: 128 }} />
          ))}
        </Box>
      )}

      {error && (
        <Box sx={{ color: 'error.main' }}>Error loading dashboard data. Please try again.</Box>
      )}

      {!isLoading && !error && (
        <>
        <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Institutions</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{institutions.length}</Box>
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
              ${(stats?.total_revenue || 0).toLocaleString()}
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {institutions.map((inst) => (
              <Box
                key={inst.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box component="span" sx={{ fontWeight: 500 }}>{inst.name}</Box>
                <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>
        </>
      )}
    </Box>
  );
}
