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
import Box from "@mui/material/Box";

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
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Transport Fleet" description="Manage vehicles, drivers, and routes" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vehicles</CardTitle>
            <DirectionsBusIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedStats.activeVehicles || typedVehicles.filter(v => v.status === "active").length}/{typedStats.totalVehicles || typedVehicles.length}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active / Total</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Drivers</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedStats.activeDrivers || typedDrivers.filter(d => d.status === "active").length}/{typedStats.totalDrivers || typedDrivers.length}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active / Total</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Routes</CardTitle>
            <RouteIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedStats.activeRoutes || typedRoutes.filter(r => r.is_active).length}/{typedStats.totalRoutes || typedRoutes.length}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Active / Total</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Students</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedStats.studentsUsingTransport || 0}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Using transport</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="vehicles" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="vehicles">Vehicles</TabsTrigger><TabsTrigger value="drivers">Drivers</TabsTrigger><TabsTrigger value="routes">Routes</TabsTrigger></TabsList>

        <TabsContent value="vehicles">
          <Card>
            <CardHeader><CardTitle>Vehicles</CardTitle><CardDescription>{typedVehicles.length} vehicles</CardDescription></CardHeader>
            <CardContent>
              {typedVehicles.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Registration</TableHead><TableHead>Make/Model</TableHead><TableHead sx={{ textAlign: 'center' }}>Capacity</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead>Insurance Expiry</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedVehicles.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell sx={{ fontFamily: 'monospace', fontWeight: 500 }}>{v.registration_number}</TableCell>
                        <TableCell>{v.make} {v.model}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{v.capacity}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[v.status] || ""}>{v.status}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>License #</TableHead><TableHead>License Expiry</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedDrivers.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{d.name}</TableCell>
                        <TableCell>{d.phone || "-"}</TableCell>
                        <TableCell sx={{ fontFamily: 'monospace' }}>{d.license_number || "-"}</TableCell>
                        <TableCell>{d.license_expiry ? format(new Date(d.license_expiry), "MMM d, yyyy") : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[d.status] || ""}>{d.status}</Badge></TableCell>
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
                  <TableHeader><TableRow><TableHead>Route Name</TableHead><TableHead>Description</TableHead><TableHead>Vehicle</TableHead><TableHead sx={{ textAlign: 'center' }}>Distance</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedRoutes.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{r.name}</TableCell>
                        <TableCell>{r.description || "-"}</TableCell>
                        <TableCell>{r.transport_vehicles?.registration_number || "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{r.distance_km ? `${r.distance_km} km` : "-"}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}>{r.is_active ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', display: 'inline' }} /> : <Box component="span" sx={{ color: 'text.disabled' }}>-</Box>}</TableCell>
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
    </Box>
  );
}
