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

interface TransportRoute { id: string; name: string; vehicle_number?: string; driver_name?: string; capacity: number; current_passengers?: number; monthly_fee: number; is_active: boolean; stops?: Array<{ id: string }> }

export default function TransportDashboard() {
  const { t } = useTranslation('pages');
  const { data: routes, isLoading, error: routesError } = useTransportRoutes();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Transport" description="Manage school transport routes" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Routes</CardTitle>
            <RouteIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRoutes.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <DirectionsBusIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeRoutes.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Passengers</CardTitle>
            <PeopleIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{totalPassengers}/{totalCapacity}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stops</CardTitle>
            <PlaceIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{totalStops}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Routes</CardTitle><CardDescription>{typedRoutes.length} routes</CardDescription></CardHeader>
        <CardContent>
          {typedRoutes.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Vehicle</TableHead><TableHead>Driver</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Monthly Fee</TableHead><TableHead className="text-center">Active</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRoutes.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell>{r.vehicle_number || "-"}</TableCell>
                    <TableCell>{r.driver_name || "-"}</TableCell>
                    <TableCell className="text-center">{r.current_passengers || 0}/{r.capacity}</TableCell>
                    <TableCell className="text-center">{r.monthly_fee.toLocaleString()}</TableCell>
                    <TableCell className="text-center"><Badge className={r.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{r.is_active ? "Yes" : "No"}</Badge></TableCell>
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
    </div>
  );
}
