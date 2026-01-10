/**
 * Transport Fleet
 * Manage school vehicles and drivers
 */

import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import PersonIcon from "@mui/icons-material/Person";
import RouteIcon from "@mui/icons-material/Route";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTransportVehicles, useTransportDrivers, useTransportRoutes, useTransportStats } from "@/hooks/useTransport";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Vehicle { id: string; registration_number: string; make?: string; model?: string; capacity: number; status: string; insurance_expiry?: string; }
interface Driver { id: string; name: string; phone?: string; license_number?: string; license_expiry?: string; status: string; }
interface Route { id: string; name: string; description?: string; is_active: boolean; distance_km?: number; transport_vehicles?: { registration_number: string }; }
interface TransportStats { totalVehicles: number; activeVehicles: number; totalDrivers: number; activeDrivers: number; totalRoutes: number; activeRoutes: number; studentsUsingTransport: number; }

export default function TransportFleet() {
  const { t } = useTranslation('pages');
  const { data: vehicles, isLoading, error: vehiclesError } = useTransportVehicles();
  const { data: drivers, error: driverError } = useTransportDrivers();
  const { data: routes, error: routeError } = useTransportRoutes();
  const { data: stats, error: statsError } = useTransportStats();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error || driverError || routeError || statsError) {
    return (
      <ErrorState
        error={error || driverError || routeError || statsError}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedVehicles = (vehicles || []) as unknown as Vehicle[];
  // useTransportDrivers returns objects with 'name', not 'full_name'
  const typedDrivers = (drivers || []) as unknown as Driver[]; 
  const typedRoutes = (routes || []) as unknown as Route[];
  const typedStats = (stats || { totalVehicles: 0, activeVehicles: 0, totalDrivers: 0, activeDrivers: 0, totalRoutes: 0, activeRoutes: 0, studentsUsingTransport: 0 }) as TransportStats;

  const statusColors: Record<string, string> = { active: "bg-green-100 text-green-800", inactive: "bg-gray-100 text-gray-800", maintenance: "bg-yellow-100 text-yellow-800", "on_leave": "bg-orange-100 text-orange-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Transport Fleet" description="Manage vehicles, drivers, and routes" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vehicles</CardTitle>
            <DirectionsBusIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedStats.activeVehicles || typedVehicles.filter(v => v.status === "active").length}/{typedStats.totalVehicles || typedVehicles.length}</div><p className="text-xs text-muted-foreground">Active / Total</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Drivers</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedStats.activeDrivers || typedDrivers.filter(d => d.status === "active").length}/{typedStats.totalDrivers || typedDrivers.length}</div><p className="text-xs text-muted-foreground">Active / Total</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Routes</CardTitle>
            <RouteIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedStats.activeRoutes || typedRoutes.filter(r => r.is_active).length}/{typedStats.totalRoutes || typedRoutes.length}</div><p className="text-xs text-muted-foreground">Active / Total</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Students</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedStats.studentsUsingTransport || 0}</div><p className="text-xs text-muted-foreground">Using transport</p></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="vehicles" className="space-y-4">
        <TabsList><TabsTrigger value="vehicles">Vehicles</TabsTrigger><TabsTrigger value="drivers">Drivers</TabsTrigger><TabsTrigger value="routes">Routes</TabsTrigger></TabsList>

        <TabsContent value="vehicles">
          <Card>
            <CardHeader><CardTitle>Vehicles</CardTitle><CardDescription>{typedVehicles.length} vehicles</CardDescription></CardHeader>
            <CardContent>
              {typedVehicles.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Registration</TableHead><TableHead>Make/Model</TableHead><TableHead className="text-center">Capacity</TableHead><TableHead className="text-center">Status</TableHead><TableHead>Insurance Expiry</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedVehicles.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-mono font-medium">{v.registration_number}</TableCell>
                        <TableCell>{v.make} {v.model}</TableCell>
                        <TableCell className="text-center">{v.capacity}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[v.status] || ""}>{v.status}</Badge></TableCell>
                        <TableCell>{v.insurance_expiry ? format(new Date(v.insurance_expiry), "MMM d, yyyy") : "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={DirectionsBusIcon}
                  title="No vehicles"
                  description="There are no vehicles configured in the fleet."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="drivers">
          <Card>
            <CardHeader><CardTitle>Drivers</CardTitle><CardDescription>{typedDrivers.length} drivers</CardDescription></CardHeader>
            <CardContent>
              {typedDrivers.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>License #</TableHead><TableHead>License Expiry</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDrivers.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.name}</TableCell>
                        <TableCell>{d.phone || "-"}</TableCell>
                        <TableCell className="font-mono">{d.license_number || "-"}</TableCell>
                        <TableCell>{d.license_expiry ? format(new Date(d.license_expiry), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell className="text-center"><Badge className={statusColors[d.status] || ""}>{d.status}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={PersonIcon}
                  title="No drivers"
                  description="There are no drivers registered in the system."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="routes">
          <Card>
            <CardHeader><CardTitle>Routes</CardTitle><CardDescription>{typedRoutes.length} routes</CardDescription></CardHeader>
            <CardContent>
              {typedRoutes.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Route Name</TableHead><TableHead>Description</TableHead><TableHead>Vehicle</TableHead><TableHead className="text-center">Distance</TableHead><TableHead className="text-center">Active</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRoutes.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">{r.name}</TableCell>
                        <TableCell>{r.description || "-"}</TableCell>
                        <TableCell>{r.transport_vehicles?.registration_number || "-"}</TableCell>
                        <TableCell className="text-center">{r.distance_km ? `${r.distance_km} km` : "-"}</TableCell>
                        <TableCell className="text-center">{r.is_active ? <CheckCircleIcon className="h-5 w-5 text-green-500 inline" /> : <span className="text-gray-400">-</span>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  icon={RouteIcon}
                  title="No routes"
                  description="There are no transport routes configured."
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
