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
import Box from "@mui/material/Box";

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
        return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Completed</Badge>;
      case "in_progress":
        return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
      case "scheduled":
        return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Scheduled</Badge>;
      case "cancelled":
        return <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Cancelled</Badge>;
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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Transport Officer Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Fleet management, route planning, and trip scheduling
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <Fuel sx={{ mr: 1, height: 16, width: 16 }} />
            Fuel Log
          </Button>
          <Button onClick={() => setIsTripDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Schedule Trip
          </Button>
        </Box>
      </Box>

      {/* Service Alert */}
      {stats?.needsService && stats.needsService > 0 && (
        <Card className="border-orange-200" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.needsService} Vehicle{stats.needsService > 1 ? "s" : ""} Need Service
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }}>
              View Details
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon className={`h-4 w-4 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {statsLoading ? "..." : stat.value}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="fleet">Fleet</TabsTrigger>
          <TabsTrigger value="routes">Routes</TabsTrigger>
          <TabsTrigger value="trips">Trips</TabsTrigger>
          <TabsTrigger value="fuel">Fuel Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="fleet" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DirectionsBusIcon sx={{ height: 20, width: 20 }} />
                Vehicle Fleet
              </CardTitle>
              <CardDescription>Manage school vehicles</CardDescription>
            </CardHeader>
            <CardContent>
              {vehiclesLoading ? (
                <p>Loading vehicles...</p>
              ) : vehicles && vehicles.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {vehicles.map((vehicle: Vehicle) => (
                    <Box key={vehicle.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                        <div>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{vehicle.registration_number}</Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{vehicle.type} • {vehicle.make} {vehicle.model}</Box>
                        </div>
                        <Badge variant={vehicle.status === "available" ? "default" : "secondary"}>
                          {vehicle.status}
                        </Badge>
                      </Box>
                      <Box sx={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <p>Capacity: {vehicle.capacity} passengers</p>
                        {vehicle.current_mileage && (
                          <Box component="p" sx={{ color: 'text.secondary' }}>Mileage: {vehicle.current_mileage.toLocaleString()} km</Box>
                        )}
                        {vehicle.service_due && (
                          <Box component="p" sx={{ color: 'warning.main', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                            <WarningIcon sx={{ height: 12, width: 12 }} />
                            Service due
                          </Box>
                        )}
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <DirectionsBusIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No vehicles registered</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="routes">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Route sx={{ height: 20, width: 20 }} />
                Transport Routes
              </CardTitle>
              <CardDescription>School bus routes and schedules</CardDescription>
            </CardHeader>
            <CardContent>
              {routes && routes.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {routes.map((route: TransportRoute) => (
                    <Box
                      key={route.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box component="h4" sx={{ fontWeight: 500 }}>{route.route_name}</Box>
                          <Badge variant={route.is_active ? "default" : "secondary"}>
                            {route.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <PlaceIcon sx={{ height: 12, width: 12 }} />
                          {route.description || "No description"}
                        </Box>
                        {route.capacity && (
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Capacity: {route.capacity}
                          </Box>
                        )}
                      </div>
                      <Button size="sm" variant="outline">View Stops</Button>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Route sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No routes configured</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trips">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Scheduled Trips
              </CardTitle>
              <CardDescription>Upcoming and recent trips</CardDescription>
            </CardHeader>
            <CardContent>
              {trips && trips.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {trips.map((trip: TransportTrip) => (
                    <Box
                      key={trip.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{trip.vehicle?.registration_number || "No vehicle"}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {trip.route?.route_name || trip.purpose || "No route"}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                          {format(new Date(trip.trip_date), "PP")}
                          {trip.departure_time && ` at ${trip.departure_time}`}
                        </Box>
                      </div>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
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
                            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Complete
                          </Button>
                        )}
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CalendarTodayIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No trips scheduled</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="fuel">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Fuel sx={{ height: 20, width: 20 }} />
                Fuel Logs
              </CardTitle>
              <CardDescription>Track fuel consumption and costs</CardDescription>
            </CardHeader>
            <CardContent>
              {fuelLogs && fuelLogs.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {fuelLogs.map((log: FuelLog) => (
                    <Box
                      key={log.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{log.vehicle?.registration_number || "Unknown vehicle"}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          {format(new Date(log.date), "PP")}
                        </Box>
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          Odometer: {log.odometer_reading?.toLocaleString() || "N/A"} km
                        </Box>
                      </div>
                      <Box sx={{ textAlign: 'right' }}>
                        <Box component="p" sx={{ fontWeight: 700 }}>{log.liters} L</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'success.main' }}>{formatCurrency(log.cost)}</Box>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <Fuel sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No fuel logs recorded</p>
                </Box>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vehicle</label>
              <Select
                value={newTrip.vehicle_id}
                onValueChange={(value) => setNewTrip({ ...newTrip, vehicle_id: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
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
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Route</label>
              <Select
                value={newTrip.route_id}
                onValueChange={(value) => setNewTrip({ ...newTrip, route_id: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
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
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date</label>
              <Input
                type="date"
                value={newTrip.trip_date}
                onChange={(e) => setNewTrip({ ...newTrip, trip_date: e.target.value })}
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Purpose</label>
              <Textarea
                value={newTrip.purpose}
                onChange={(e) => setNewTrip({ ...newTrip, purpose: e.target.value })}
                placeholder="Trip purpose..."
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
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
    </Box>
  );
}
