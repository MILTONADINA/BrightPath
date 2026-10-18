/**
 * Network Management
 * View and manage all networks, institutions, and assignments
 */


import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import PeopleIcon from "@mui/icons-material/People";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { fetchNetworks } from "@/lib/api/platform";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

export default function NetworkManagement() {
  const navigate = useNavigate();

  const { data: networks, isLoading, error, refetch } = useQuery({
    queryKey: ["networks"],
    queryFn: () => fetchNetworks(),
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Network Management</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Manage group networks and institutions</Box>
        </div>
        <Button
          onClick={() => { void navigate("/platform/networks/create"); /* navigate result is handled by the router */ }}
          disabled
          title="Network creation is not available yet"
        >
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Network
        </Button>
      </Box>

      <Box
        sx={{
          p: 2,
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          bgcolor: 'action.hover',
          fontSize: '0.875rem',
          color: 'text.secondary',
        }}
      >
        Network management (grouping multiple institutions into a district or
        federation) is coming soon. There are no networks to show yet.
      </Box>

      {error && <ErrorState error={error} retry={() => { void refetch(); /* TanStack refetch/invalidate resolves instead of rejecting by default */ }} />}

      {/* Networks Grid */}
      {!error && (
      <>
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {networks?.map((network) => (
          <Card key={network.id} sx={{ cursor: 'pointer', transition: 'color 150ms, background-color 150ms', '&:hover': { borderColor: 'primary.main' } }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <BusinessIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                <Badge variant="outline">Active</Badge>
              </Box>
              <CardTitle sx={{ mt: 2 }}>{network.name}</CardTitle>
              <CardDescription>Network ID: {network.id}</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center' }}>
                    <PeopleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Institutions
                  </Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>0</Box>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                  <Box component="span" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center' }}>
                    <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Total Revenue
                  </Box>
                  <Box component="span" sx={{ fontWeight: 500 }}>$0</Box>
                </Box>
              </Box>
              <Button
                sx={{ width: '100%', mt: 2 }}
                variant="outline"
                onClick={() => { void navigate(`/platform/networks/${network.id}`); /* navigate result is handled by the router */ }}
              >
                Manage
              </Button>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Empty State */}
      {!isLoading && networks?.length === 0 && (
        <Card>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6 }}>
            <BusinessIcon sx={{ height: 48, width: 48, color: 'text.secondary', mb: 2 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No networks yet</Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 2 }}>Network creation is coming soon</Box>
            <Button
              onClick={() => { void navigate("/platform/networks/create"); /* navigate result is handled by the router */ }}
              disabled
              title="Network creation is not available yet"
            >
              <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Create Network
            </Button>
          </CardContent>
        </Card>
      )}
      </>
      )}
    </Box>
  );
}
