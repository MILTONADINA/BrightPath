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
  registration_number: string; 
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
  const [newRoute, setNewRoute] = useState({ name: "", description: "", distance_km: 0 });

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
        setNewRoute({ name: "", description: "", distance_km: 0 }); 
      },
    });
  };

  if (routesLoading || vehiclesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (routeError || vehicleError) {
    return <ErrorState error={routeError || vehicleError} title="Failed to load transport data" />;
  }

  const typedRoutes = (routes || []) as TransportRoute[];
  const typedVehicles = (vehicles || []) as TransportVehicle[];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Transport Management" description="Manage routes and vehicles" />
        <Button onClick={() => setShowCreateDialog(true)}>
          <AddIcon className="h-4 w-4 mr-2" />Add Route
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Vehicles</CardTitle>
            <DirectionsBusIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedVehicles.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Vehicles</CardTitle>
            <DirectionsBusIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {typedVehicles.filter(v => v.status === "active").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Routes</CardTitle>
            <RouteIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRoutes.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Routes</CardTitle>
            <RouteIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {typedRoutes.filter(r => r.is_active).length}
            </div>
          </CardContent>
        </Card>
      </div>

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
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedRoutes.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">{r.name || r.route_name}</TableCell>
                    <TableCell>{r.description || "-"}</TableCell>
                    <TableCell>{r.distance_km ? `${r.distance_km} km` : "-"}</TableCell>
                    <TableCell>{r.estimated_duration ? `${r.estimated_duration} min` : "-"}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={r.is_active ? "default" : "secondary"}>
                        {r.is_active ? "Active" : "Inactive"}
                      </Badge>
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
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedVehicles.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium">{v.registration_number}</TableCell>
                    <TableCell><PersonIcon className="h-4 w-4 inline mr-1" />{v.capacity}</TableCell>
                    <TableCell className="text-center">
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
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Route Name</Label>
              <Input 
                value={newRoute.name} 
                onChange={(e) => setNewRoute({ ...newRoute, name: e.target.value })} 
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input 
                value={newRoute.description} 
                onChange={(e) => setNewRoute({ ...newRoute, description: e.target.value })} 
              />
            </div>
            <div className="space-y-2">
              <Label>Distance (km)</Label>
              <Input 
                type="number" 
                value={newRoute.distance_km} 
                onChange={(e) => setNewRoute({ ...newRoute, distance_km: parseFloat(e.target.value) || 0 })} 
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newRoute.name || createRoute.isPending}>
              {createRoute.isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
