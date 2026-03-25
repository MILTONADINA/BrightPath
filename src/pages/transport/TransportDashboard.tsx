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
import { useTransportRoutes } from "@/hooks/useTransport";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface TransportRoute { id: string; name: string; vehicle_number?: string; driver_name?: string; capacity: number; current_passengers?: number; monthly_fee: number; is_active: boolean; stops?: Array<{ id: string }> }

export default function TransportDashboard() {
  const { t } = useTranslation('pages');
  const { data: routes, isLoading, error: routesError } = useTransportRoutes();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedRoutes = (routes || []) as TransportRoute[];
  const activeRoutes = typedRoutes.filter(r => r.is_active);
  const totalCapacity = typedRoutes.reduce((s, r) => s + (r.capacity || 0), 0);
  const totalPassengers = typedRoutes.reduce((s, r) => s + (r.current_passengers || 0), 0);
  const totalStops = typedRoutes.reduce((s, r) => s + (r.stops?.length || 0), 0);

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
                    <TableCell sx={{ fontWeight: 500 }}>{r.name}</TableCell>
                    <TableCell>{r.vehicle_number || "-"}</TableCell>
                    <TableCell>{r.driver_name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.current_passengers || 0}/{r.capacity}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{r.monthly_fee.toLocaleString()}</TableCell>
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
