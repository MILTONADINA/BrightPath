/**
 * Transport Route Management
 * Manage school transport routes and vehicles
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import { EmptyState } from "@/components/shared/EmptyState";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import AddIcon from "@mui/icons-material/Add";
import RouteIcon from "@mui/icons-material/Route";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTransportVehicles, useTransportRoutes, useCreateRoute } from "@/hooks/useTransport";
import Box from "@mui/material/Box";
import { RouteVersionsDialog } from "./custody/RouteVersionsDialog";

interface TransportRoute { 
  id: string; 
  name?: string; 
  route_name?: string; 
  description?: string; 
  is_active: boolean; 
  distance_km?: number; 
  estimated_duration?: number; 
}

interface TransportVehicle {
  id: string;
  vehicle_registration: string;
  capacity: number;
  status: string;
}

interface CreateRoutePayload { 
  route_name: string; 
  description?: string; 
  is_active: boolean; 
}

export default function TransportRouteManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newRoute, setNewRoute] = useState({ name: "", description: "" });
  const [versionsFor, setVersionsFor] = useState<{ id: string; name: string } | null>(null);

  const { data: routes, isLoading: routesLoading, error: routeError } = useTransportRoutes();
  const { data: vehicles, isLoading: vehiclesLoading, error: vehicleError } = useTransportVehicles();
  const createRoute = useCreateRoute();

  const handleCreate = () => {
    const payload: CreateRoutePayload = { 
      route_name: newRoute.name, 
      description: newRoute.description,
      is_active: true 
    };
    createRoute.mutate(payload as Parameters<typeof createRoute.mutate>[0], { 
      onSuccess: () => { 
        setShowCreateDialog(false);
        setNewRoute({ name: "", description: "" });
      },
    });
  };

  if (routesLoading || vehiclesLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }
  
  if (routeError || vehicleError) {
    return <ErrorState error={routeError || vehicleError} title="Failed to load transport data" />;
  }

  const typedRoutes = (routes || []) as TransportRoute[];
  const typedVehicles = (vehicles || []) as TransportVehicle[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Transport Management" description="Manage routes and vehicles" />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />Add Route
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Vehicles</CardTitle>
            <DirectionsBusIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedVehicles.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Vehicles</CardTitle>
            <DirectionsBusIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {typedVehicles.filter(v => v.status === "active").length}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Routes</CardTitle>
            <RouteIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRoutes.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Routes</CardTitle>
            <RouteIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>
              {typedRoutes.filter(r => r.is_active).length}
            </Box>
          </CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Transport Routes</CardTitle>
          <CardDescription>{typedRoutes.length} routes configured</CardDescription>
        </CardHeader>
        <CardContent>
          {typedRoutes.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Route Name</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Distance</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                  <TableHead>Versions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedRoutes.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{r.name || r.route_name}</TableCell>
                    <TableCell>{r.description || "-"}</TableCell>
                    <TableCell>{r.distance_km ? `${r.distance_km} km` : "-"}</TableCell>
                    <TableCell>{r.estimated_duration ? `${r.estimated_duration} min` : "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={r.is_active ? "default" : "secondary"}>
                        {r.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Button variant="outline" onClick={() => setVersionsFor({ id: r.id, name: r.name || r.route_name || "Route" })}>Versions</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={RouteIcon}
              title="No routes configured"
              description="Create a new transport route to get started."
              actionLabel="Add Route"
              onAction={() => setShowCreateDialog(true)}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vehicles</CardTitle>
          <CardDescription>{typedVehicles.length} vehicles</CardDescription>
        </CardHeader>
        <CardContent>
          {typedVehicles.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Registration</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedVehicles.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{v.vehicle_registration}</TableCell>
                    <TableCell><PersonIcon sx={{ height: 16, width: 16, display: 'inline', mr: 0.5 }} />{v.capacity}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={v.status === "active" ? "default" : "secondary"}>
                        {v.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={DirectionsBusIcon}
              title="No vehicles"
              description="No vehicles have been added to the fleet yet."
            />
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Route</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Route Name</Label>
              <Input 
                value={newRoute.name} 
                onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })} 
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Description</Label>
              <Input 
                value={newRoute.description} 
                onChange={(e) => setNewRoute({ ...newRoute, description: e.target.value })} 
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newRoute.name || createRoute.isPending}>
              {createRoute.isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {versionsFor && (
        <RouteVersionsDialog routeId={versionsFor.id} routeName={versionsFor.name} open onClose={() => setVersionsFor(null)} />
      )}
    </Box>
  );
}
