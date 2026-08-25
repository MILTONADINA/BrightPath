import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ErrorIcon from "@mui/icons-material/Error";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchLibraryStatistics } from "@/lib/api/library";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

export function LibraryStatisticsTab() {
  const { profile } = useAuth();

  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["library-stats", profile?.tenant_id],
    queryFn: () => fetchLibraryStatistics(),
    enabled: !!profile?.tenant_id
  });

  if (isLoading) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>Loading statistics...</Box>
      </Box>
    );
  }

  if (!profile?.tenant_id) {
    return (
      <ErrorState
        title="School context unavailable"
        message="Select or restore a school context before reading library statistics."
      />
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load library statistics"
        retry={() => void refetch()}
      />
    );
  }

  if (!stats) {
    return (
      <Box sx={{ textAlign: 'center', py: 6 }}>
        <Box component="p" sx={{ color: 'text.secondary' }}>No statistics available</Box>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Library Statistics</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Overview of library usage and performance metrics
        </Box>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Books</CardTitle>
              <MenuBookIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalBooks}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Physical copies in collection
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Available Books</CardTitle>
              <MenuBookIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{stats.availableBooks}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Ready to borrow
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currently Issued</CardTitle>
              <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.issuedBooks}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Out on loan
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader sx={{ pb: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Overdue Books</CardTitle>
              <ErrorIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
            </Box>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'error.main' }}>{stats.overdueBooks}</Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
              Need attention
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
        <Card>
          <CardHeader>
            <CardTitle>Transaction Metrics</CardTitle>
            <CardDescription>Library activity and usage patterns</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Transactions</Box>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.totalTransactions}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Issues</Box>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.activeIssues}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Circulation Rate</Box>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.circulationRate}</Box>
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20 }} />
              Reader Engagement
            </CardTitle>
            <CardDescription>Student participation in library</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Active Borrowers</Box>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats.uniqueBorrowers}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Utilization Rate</Box>
              <Box component="span" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {stats.totalBooks > 0
                  ? `${Math.min(100, (stats.issuedBooks / stats.totalBooks) * 100).toFixed(1)}%`
                  : '—'}
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
