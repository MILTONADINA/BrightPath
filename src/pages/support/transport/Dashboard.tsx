import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import PlaceIcon from "@mui/icons-material/Place";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import {
  useTransportOfficerStats,
  useVehicles,
  useTransportRoutes,
  useTransportTrips,
  useFuelLogs,
  useScheduleTrip,
  useUpdateTripStatus,
  Vehicle,
  TransportTrip,
  FuelLog,
  TransportRoute,
} from "@/hooks/useTransport";
import { useTranslation } from "react-i18next";

export default function TransportOfficerDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("fleet");
  const [isTripDialogOpen, setIsTripDialogOpen] = useState(false);
  const [newTrip, setNewTrip] = useState({
    vehicle_id: "",
    route_id: "",
    trip_date: "",
    purpose: "",
    status: "scheduled" as const,
  });

  // Use hooks instead of direct Supabase calls
  const { data: stats, isLoading: statsLoading, error: statsError } = useTransportOfficerStats();
  const { data: vehicles, isLoading: vehiclesLoading, error: vehiclesError } = useVehicles();
  const { data: routes, error: routesError } = useTransportRoutes();
  const { data: trips, error: tripsError } = useTransportTrips(20);
  const { data: fuelLogs, error: fuelLogsError } = useFuelLogs(15);
  
  const scheduleTripMutation = useScheduleTrip();
  const updateTripStatusMutation = useUpdateTripStatus();

  const handleScheduleTrip = () => {
    scheduleTripMutation.mutate(newTrip, {
      onSuccess: () => {
        setIsTripDialogOpen(false);
        setNewTrip({
          vehicle_id: "",
          route_id: "",
          trip_date: "",
          purpose: "",
          status: "scheduled",
        });
      },
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge className="bg-green-100 text-green-800">Completed</Badge>;
      case "in_progress":
        return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>;
      case "scheduled":
        return <Badge className="bg-yellow-100 text-yellow-800">Scheduled</Badge>;
      case "cancelled":
        return <Badge className="bg-red-100 text-red-800">Cancelled</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
    }).format(amount);
  };

  const statCards = [
    { label: "Total Vehicles", value: stats?.totalVehicles || 0, icon: DirectionsBusIcon, color: "text-blue-600" },
    { label: "Active Routes", value: stats?.activeRoutes || 0, icon: Route, color: "text-green-600" },
    { label: "Trips Today", value: stats?.todayTrips || 0, icon: CalendarTodayIcon, color: "text-purple-600" },
    { label: "Service Due", value: stats?.needsService || 0, icon: WarningIcon, color: "text-orange-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Transport Officer Dashboard</h1>
          <p className="text-muted-foreground">
            Fleet management, route planning, and trip scheduling
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <Fuel className="mr-2 h-4 w-4" />
            Fuel Log
          </Button>
          <Button onClick={() => setIsTripDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            Schedule Trip
          </Button>
        </div>
      </div>

      {/* Service Alert */}
      {stats?.needsService && stats.needsService > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <WarningIcon className="h-5 w-5" />
              {stats.needsService} Vehicle{stats.needsService > 1 ? "s" : ""} Need Service
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white">
              View Details
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {statsLoading ? "..." : stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="fleet">Fleet</TabsTrigger>
          <TabsTrigger value="routes">Routes</TabsTrigger>
          <TabsTrigger value="trips">Trips</TabsTrigger>
          <TabsTrigger value="fuel">Fuel Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="fleet" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DirectionsBusIcon className="h-5 w-5" />
                Vehicle Fleet
              </CardTitle>
              <CardDescription>Manage school vehicles</CardDescription>
            </CardHeader>
            <CardContent>
              {vehiclesLoading ? (
                <p>Loading vehicles...</p>
              ) : vehicles && vehicles.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {vehicles.map((vehicle: Vehicle) => (
                    <div key={vehicle.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <h4 className="font-medium">{vehicle.registration_number}</h4>
                          <p className="text-sm text-muted-foreground">{vehicle.type} • {vehicle.make} {vehicle.model}</p>
                        </div>
                        <Badge variant={vehicle.status === "available" ? "default" : "secondary"}>
                          {vehicle.status}
                        </Badge>
                      </div>
                      <div className="text-sm space-y-1">
                        <p>Capacity: {vehicle.capacity} passengers</p>
                        {vehicle.current_mileage && (
                          <p className="text-muted-foreground">Mileage: {vehicle.current_mileage.toLocaleString()} km</p>
                        )}
                        {vehicle.service_due && (
                          <p className="text-orange-600 flex items-center gap-1">
                            <WarningIcon className="h-3 w-3" />
                            Service due
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <DirectionsBusIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No vehicles registered</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="routes">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Route className="h-5 w-5" />
                Transport Routes
              </CardTitle>
              <CardDescription>School bus routes and schedules</CardDescription>
            </CardHeader>
            <CardContent>
              {routes && routes.length > 0 ? (
                <div className="space-y-3">
                  {routes.map((route: TransportRoute) => (
                    <div
                      key={route.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-medium">{route.route_name}</h4>
                          <Badge variant={route.is_active ? "default" : "secondary"}>
                            {route.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <PlaceIcon className="h-3 w-3" />
                          {route.description || "No description"}
                        </p>
                        {route.capacity && (
                          <p className="text-xs text-muted-foreground">
                            Capacity: {route.capacity}
                          </p>
                        )}
                      </div>
                      <Button size="sm" variant="outline">View Stops</Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Route className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No routes configured</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trips">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Scheduled Trips
              </CardTitle>
              <CardDescription>Upcoming and recent trips</CardDescription>
            </CardHeader>
            <CardContent>
              {trips && trips.length > 0 ? (
                <div className="space-y-3">
                  {trips.map((trip: TransportTrip) => (
                    <div
                      key={trip.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{trip.vehicle?.registration_number || "No vehicle"}</p>
                        <p className="text-sm text-muted-foreground">
                          {trip.route?.route_name || trip.purpose || "No route"}
                        </p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <AccessTimeIcon className="h-3 w-3" />
                          {format(new Date(trip.trip_date), "PP")}
                          {trip.departure_time && ` at ${trip.departure_time}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(trip.status)}
                        {trip.status === "scheduled" && (
                          <Button
                            size="sm"
                            onClick={() => updateTripStatusMutation.mutate({ tripId: trip.id, status: "in_progress" })}
                          >
                            Start
                          </Button>
                        )}
                        {trip.status === "in_progress" && (
                          <Button
                            size="sm"
                            onClick={() => updateTripStatusMutation.mutate({ tripId: trip.id, status: "completed" })}
                          >
                            <CheckCircleIcon className="h-4 w-4 mr-1" />
                            Complete
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CalendarTodayIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No trips scheduled</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fuel">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Fuel className="h-5 w-5" />
                Fuel Logs
              </CardTitle>
              <CardDescription>Track fuel consumption and costs</CardDescription>
            </CardHeader>
            <CardContent>
              {fuelLogs && fuelLogs.length > 0 ? (
                <div className="space-y-3">
                  {fuelLogs.map((log: FuelLog) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{log.vehicle?.registration_number || "Unknown vehicle"}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(log.date), "PP")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Odometer: {log.odometer_reading?.toLocaleString() || "N/A"} km
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{log.liters} L</p>
                        <p className="text-sm text-green-600">{formatCurrency(log.cost)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <Fuel className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No fuel logs recorded</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Schedule Trip Dialog */}
      <Dialog open={isTripDialogOpen} onOpenChange={setIsTripDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule Trip</DialogTitle>
            <DialogDescription>Plan a new transport trip</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Vehicle</label>
              <Select
                value={newTrip.vehicle_id}
                onValueChange={(value) => setNewTrip({ ...newTrip, vehicle_id: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select vehicle" />
                </SelectTrigger>
                <SelectContent>
                  {vehicles?.filter((v: Vehicle) => v.status === "available").map((v: Vehicle) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.registration_number} ({v.type})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Route</label>
              <Select
                value={newTrip.route_id}
                onValueChange={(value) => setNewTrip({ ...newTrip, route_id: value })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select route" />
                </SelectTrigger>
                <SelectContent>
                  {routes?.filter((r: TransportRoute) => r.is_active).map((r: TransportRoute) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.route_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Date</label>
              <Input
                type="date"
                value={newTrip.trip_date}
                onChange={(e) => setNewTrip({ ...newTrip, trip_date: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Purpose</label>
              <Textarea
                value={newTrip.purpose}
                onChange={(e) => setNewTrip({ ...newTrip, purpose: e.target.value })}
                placeholder="Trip purpose..."
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsTripDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleScheduleTrip}
              disabled={scheduleTripMutation.isPending || !newTrip.vehicle_id || !newTrip.trip_date}
            >
              {scheduleTripMutation.isPending ? "Scheduling..." : "Schedule Trip"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
