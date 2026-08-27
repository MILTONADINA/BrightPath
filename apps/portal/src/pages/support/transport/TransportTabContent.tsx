/**
 * Tab content panels for Transport Officer Dashboard
 */
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import PlaceIcon from "@mui/icons-material/Place";
import RouteIcon from "@mui/icons-material/Route";
import LocalGasStationIcon from "@mui/icons-material/LocalGasStation";
import WarningIcon from "@mui/icons-material/Warning";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  Vehicle,
  TransportTrip,
  FuelLog,
  TransportRoute,
} from "@/hooks/useTransport";
import Box from "@mui/material/Box";

interface TransportTabContentProps {
  vehicles: Vehicle[] | undefined;
  vehiclesLoading: boolean;
  routes: TransportRoute[] | undefined;
  trips: TransportTrip[] | undefined;
  fuelLogs: FuelLog[] | undefined;
  getStatusBadge: (status: string) => JSX.Element;
  formatCurrency: (amount: unknown) => string;
  onUpdateTripStatus: (tripId: string, status: TransportTrip['status']) => void;
}

export function TransportTabContent({
  vehicles,
  vehiclesLoading,
  routes,
  trips,
  fuelLogs,
  getStatusBadge,
  formatCurrency,
  onUpdateTripStatus,
}: TransportTabContentProps) {
  return (
    <>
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
              <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
                {vehicles.map((vehicle: Vehicle) => (
                  <Box key={vehicle.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <div>
                        <Box component="h4" sx={{ fontWeight: 500 }}>{vehicle.registration_number}</Box>
                        {/* make/model are NULLABLE columns (schema.prisma model
                            transport_vehicles: `make String? @db.VarChar(100)`),
                            so a fixed "type • make model" template rendered a
                            dangling bullet and a stray space on any vehicle
                            registered without them. Join only what exists. */}
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{[vehicle.type, [vehicle.make, vehicle.model].filter(Boolean).join(" ")].filter(Boolean).join(" • ")}</Box>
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
              <RouteIcon sx={{ height: 20, width: 20 }} />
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
                    <Button size="sm" variant="outline" disabled title="Route stops view coming soon" aria-label="View Stops (coming soon)">View Stops</Button>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <RouteIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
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
                        {formatDbDate(trip.trip_date, "PP")}
                        {trip.departure_time && ` at ${trip.departure_time}`}
                      </Box>
                    </div>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {getStatusBadge(trip.status)}
                      {trip.status === "scheduled" && (
                        <Button
                          size="sm"
                          onClick={() => onUpdateTripStatus(trip.id, "in_progress")}
                        >
                          Start
                        </Button>
                      )}
                      {trip.status === "in_progress" && (
                        <Button
                          size="sm"
                          onClick={() => onUpdateTripStatus(trip.id, "completed")}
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
              <LocalGasStationIcon sx={{ height: 20, width: 20 }} />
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
                        {formatDbDate(log.date, "PP")}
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
                <LocalGasStationIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                <p>No fuel logs recorded</p>
              </Box>
            )}
          </CardContent>
        </Card>
      </TabsContent>
    </>
  );
}
