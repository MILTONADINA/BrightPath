/**
 * Transport Dashboard
 * Manage transport routes, stops, and student assignments
 */

import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import RouteIcon from "@mui/icons-material/Route";
import PeopleIcon from "@mui/icons-material/People";
import PlaceIcon from "@mui/icons-material/Place";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTransportRoutes, useTransportStats } from "@/hooks/useTransport";
import type { TransportRoute as ApiTransportRoute } from "@/lib/api/transport";
import {
  formatFeeAggregate,
  resolveNamedFeeCurrency,
} from "@/lib/fee-currency";

import Box from "@mui/material/Box";

// The findAllRoutes backend include returns route_stops[] and a _count of
// transport_assignments (there is no current_passengers column). Extend the
// canonical API type with those two joined shapes so the runtime data and the
// TypeScript type agree.
type TransportRoute = ApiTransportRoute & {
  route_stops?: Array<{ id: string }>;
  _count?: { transport_assignments?: number };
};

export default function TransportDashboard() {
  const { data: routes, isLoading, error, } = useTransportRoutes();
  const {
    data: stats,
    isLoading: statsLoading,
    error: statsError,
  } = useTransportStats();

  if (isLoading || statsLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error || statsError) {
    return (
      <ErrorState
        error={error ?? statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedRoutes = (routes || []) as TransportRoute[];
  const activeRoutes = typedRoutes.filter(r => r.is_active);
  const totalCapacity = typedRoutes.reduce((s, r) => s + (r.capacity || 0), 0);
  const totalPassengers = typedRoutes.reduce((s, r) => s + (r._count?.transport_assignments || 0), 0);
  const totalStops = typedRoutes.reduce((s, r) => s + (r.route_stops?.length || 0), 0);
  const moneyCurrency = resolveNamedFeeCurrency(stats?.currency);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Transport" description="Manage school transport routes" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Routes</CardTitle>
            <RouteIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRoutes.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <DirectionsBusIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeRoutes.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Passengers</CardTitle>
            <PeopleIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{totalPassengers}/{totalCapacity}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stops</CardTitle>
            <PlaceIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{totalStops}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Routes</CardTitle><CardDescription>{typedRoutes.length} routes</CardDescription></CardHeader>
        <CardContent>
          {typedRoutes.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Vehicle</TableHead><TableHead>Driver</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Monthly Fee</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRoutes.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.route_name}</TableCell>
                    <TableCell>{r.vehicle_registration || "-"}</TableCell>
                    <TableCell>{r.driver_name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r._count?.transport_assignments || 0}/{r.capacity ?? 0}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.monthly_fee != null ? formatFeeAggregate(r.monthly_fee, moneyCurrency) : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={r.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{r.is_active ? "Yes" : "No"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={DirectionsBusIcon}
              title="No routes"
              description="No transport routes configured."
            />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
