import { useState } from "react";
import {
  useTransportRoutes,
  useTransportRoute,
  useCreateTransportRoute,
  useUpdateTransportRoute,
  useDeleteTransportRoute,
  useCreateRouteStop,
  useDeleteRouteStop,
  useTransportStats,
} from "@/hooks/useTransport";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Bus,
  MapPin,
  Users,
  DollarSign,
  Plus,
  Pencil,
  Trash2,
  Eye,
} from "lucide-react";
import { toast } from "sonner";

export default function TransportManagement() {
  const { data: routes, isLoading } = useTransportRoutes();
  const { data: stats } = useTransportStats();
  const createRoute = useCreateTransportRoute();
  const updateRoute = useUpdateTransportRoute();
  const deleteRoute = useDeleteTransportRoute();

  const [selectedRoute, setSelectedRoute] = useState<string | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newRoute, setNewRoute] = useState({
    name: "",
    description: "",
    vehicle_number: "",
    driver_name: "",
    driver_phone: "",
    capacity: 40,
    monthly_fee: 3000,
  });

  const handleCreateRoute = () => {
    createRoute.mutate(newRoute, {
      onSuccess: () => {
        setIsAddDialogOpen(false);
        setNewRoute({
          name: "",
          description: "",
          vehicle_number: "",
          driver_name: "",
          driver_phone: "",
          capacity: 40,
          monthly_fee: 3000,
        });
        toast.success("Route created successfully");
      },
    });
  };

  const handleDeleteRoute = (routeId: string) => {
    if (confirm("Are you sure you want to delete this route?")) {
      deleteRoute.mutate(routeId);
    }
  };

  const handleToggleActive = (routeId: string, currentStatus: boolean) => {
    updateRoute.mutate({ id: routeId, is_active: !currentStatus });
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Transport Management</h1>
          <p className="text-muted-foreground">
            Manage school bus routes, stops, and student assignments
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Route
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create New Route</DialogTitle>
              <DialogDescription>
                Add a new transport route for students
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Route Name</Label>
                <Input
                  id="name"
                  placeholder="e.g., Route A - North"
                  value={newRoute.name}
                  onChange={(e) =>
                    setNewRoute({ ...newRoute, name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  placeholder="Brief description of the route"
                  value={newRoute.description}
                  onChange={(e) =>
                    setNewRoute({ ...newRoute, description: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="vehicle">Vehicle Number</Label>
                  <Input
                    id="vehicle"
                    placeholder="KAA 123B"
                    value={newRoute.vehicle_number}
                    onChange={(e) =>
                      setNewRoute({
                        ...newRoute,
                        vehicle_number: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="capacity">Capacity</Label>
                  <Input
                    id="capacity"
                    type="number"
                    value={newRoute.capacity}
                    onChange={(e) =>
                      setNewRoute({
                        ...newRoute,
                        capacity: parseInt(e.target.value),
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="driver">Driver Name</Label>
                  <Input
                    id="driver"
                    placeholder="John Doe"
                    value={newRoute.driver_name}
                    onChange={(e) =>
                      setNewRoute({ ...newRoute, driver_name: e.target.value })
                    }
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="phone">Driver Phone</Label>
                  <Input
                    id="phone"
                    placeholder="+254..."
                    value={newRoute.driver_phone}
                    onChange={(e) =>
                      setNewRoute({ ...newRoute, driver_phone: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="fee">Monthly Fee (KES)</Label>
                <Input
                  id="fee"
                  type="number"
                  value={newRoute.monthly_fee}
                  onChange={(e) =>
                    setNewRoute({
                      ...newRoute,
                      monthly_fee: parseInt(e.target.value),
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setIsAddDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateRoute}
                disabled={createRoute.isPending || !newRoute.name}
              >
                Create Route
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Routes</CardTitle>
            <Bus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalRoutes || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Stops</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalStops || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Students Using
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.totalStudents || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Monthly Revenue
            </CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              KES {((stats?.monthlyRevenue || 0) / 1000).toFixed(0)}K
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Routes Table */}
      <Card>
        <CardHeader>
          <CardTitle>Routes</CardTitle>
          <CardDescription>Manage all transport routes</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading routes...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Route Name</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Driver</TableHead>
                  <TableHead>Capacity</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routes?.map((route) => (
                  <TableRow key={route.id}>
                    <TableCell className="font-medium">{route.name}</TableCell>
                    <TableCell>{route.vehicle_number || "-"}</TableCell>
                    <TableCell>
                      {route.driver_name && (
                        <div>
                          <div>{route.driver_name}</div>
                          <div className="text-sm text-muted-foreground">
                            {route.driver_phone}
                          </div>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>{route.capacity}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          route.current_passengers >= route.capacity
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {route.current_passengers}/{route.capacity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      KES {route.monthly_fee?.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Switch
                        checked={route.is_active}
                        onCheckedChange={() =>
                          handleToggleActive(route.id, route.is_active)
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelectedRoute(route.id)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteRoute(route.id)}
                          disabled={deleteRoute.isPending}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {routes?.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No routes found. Create your first route to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Route Stops Dialog */}
      {selectedRoute && (
        <RouteStopsDialog
          routeId={selectedRoute}
          onClose={() => setSelectedRoute(null)}
        />
      )}
    </div>
  );
}

function RouteStopsDialog({
  routeId,
  onClose,
}: {
  routeId: string;
  onClose: () => void;
}) {
  const { data: route } = useTransportRoute(routeId);
  const stops = route?.stops || [];
  const createStop = useCreateRouteStop();
  const deleteStop = useDeleteRouteStop();
  const [newStop, setNewStop] = useState({
    name: "",
    pickup_time: "",
    dropoff_time: "",
  });

  const handleAddStop = () => {
    if (!newStop.name) return;
    createStop.mutate(
      {
        route_id: routeId,
        name: newStop.name,
        pickup_time: newStop.pickup_time || undefined,
        dropoff_time: newStop.dropoff_time || undefined,
        stop_order: (stops?.length || 0) + 1,
      },
      {
        onSuccess: () => {
          setNewStop({ name: "", pickup_time: "", dropoff_time: "" });
        },
      }
    );
  };

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Route Stops</DialogTitle>
          <DialogDescription>
            Manage pickup and dropoff stops for this route
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Stop name"
              value={newStop.name}
              onChange={(e) => setNewStop({ ...newStop, name: e.target.value })}
            />
            <Input
              type="time"
              placeholder="Pickup"
              value={newStop.pickup_time}
              onChange={(e) =>
                setNewStop({ ...newStop, pickup_time: e.target.value })
              }
              className="w-28"
            />
            <Button onClick={handleAddStop} disabled={createStop.isPending}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2 max-h-64 overflow-auto">
            {stops?.map((stop, index) => (
              <div
                key={stop.id}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <Badge variant="outline">{index + 1}</Badge>
                  <div>
                    <div className="font-medium">{stop.name}</div>
                    <div className="text-sm text-muted-foreground">
                      {stop.pickup_time || "No time set"}
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteStop.mutate(stop.id)}
                  disabled={deleteStop.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {stops?.length === 0 && (
              <div className="text-center py-4 text-muted-foreground">
                No stops added yet
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
