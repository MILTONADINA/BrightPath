import { useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import WarningIcon from "@mui/icons-material/Warning";
import Route from "@mui/icons-material/Route";
import Fuel from "@mui/icons-material/LocalGasStation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useTransportOfficerStats,
  useVehicles,
  useTransportRoutes,
  useTransportTrips,
  useFuelLogs,
  useScheduleTrip,
  useUpdateTripStatus,
} from "@/hooks/useTransport";
import { TRANSPORT_TRIPS_AVAILABLE, TRANSPORT_FUEL_AVAILABLE } from "@/lib/api/transport";
import Box from "@mui/material/Box";
import { TransportTabContent } from "./TransportTabContent";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { ScheduleTripDialog } from "./ScheduleTripDialog";
import { ErrorState } from "@/components/shared/ErrorState";

export default function TransportOfficerDashboard() {
  const [activeTab, setActiveTab] = useState("fleet");
  const [isTripDialogOpen, setIsTripDialogOpen] = useState(false);
  const [newTrip, setNewTrip] = useState({
    vehicle_id: "",
    route_id: "",
    trip_date: "",
    purpose: "",
    status: "scheduled" as const,
  });

  const statsRead = useTransportOfficerStats();
  const vehiclesRead = useVehicles();
  const routesRead = useTransportRoutes();
  const tripsRead = useTransportTrips(20);
  const fuelRead = useFuelLogs(15);
  const { data: stats, isLoading: statsLoading } = statsRead;
  const { data: vehicles, isLoading: vehiclesLoading } = vehiclesRead;
  const { data: routes } = routesRead;
  const { data: trips } = tripsRead;
  const { data: fuelLogs } = fuelRead;

  const scheduleTripMutation = useScheduleTrip();
  const updateTripStatusMutation = useUpdateTripStatus();

  // One intent per pending submission: minted on the first submit, re-sent by
  // every re-click until the mutation succeeds, then cleared. A re-click after
  // a timeout therefore replays the committed trip instead of creating a second
  // one. Editing the form makes it a different request, so it gets a new intent.
  const pendingIntent = useRef<{ id: string; draft: string } | null>(null);

  const handleScheduleTrip = () => {
    if (scheduleTripMutation.isPending) return;
    const draft = JSON.stringify(newTrip);
    if (pendingIntent.current?.draft !== draft) {
      pendingIntent.current = { id: crypto.randomUUID(), draft };
    }
    scheduleTripMutation.mutate({ ...newTrip, intent_id: pendingIntent.current.id }, {
      onSuccess: () => {
        pendingIntent.current = null;
        setIsTripDialogOpen(false);
        setNewTrip({ vehicle_id: "", route_id: "", trip_date: "", purpose: "", status: "scheduled" });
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

  // fuel_logs.cost has no currency column, so the tenant's configured unit is
  // the correct label. Hard-coding en-KE/KES printed "KSh" over a Nigerian
  // school's naira fuel spend.
  const { formatCurrency } = useTenantConfig();

  const failedRead = [statsRead, vehiclesRead, routesRead, tripsRead, fuelRead]
    .find((read) => read.error);
  // INV-TRUTH-001: an outage in any fleet read is not an all-zero/empty fleet.
  // Keep the failed state distinct and let the officer retry every dependent read.
  if (failedRead?.error) {
    return <ErrorState error={failedRead.error} title="Failed to load transport dashboard"
      retry={() => void Promise.all([statsRead, vehiclesRead, routesRead, tripsRead, fuelRead].map((read) => read.refetch()))} />;
  }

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
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Transport Officer Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Fleet management, route planning, and trip scheduling</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            variant="outline"
            disabled={!TRANSPORT_FUEL_AVAILABLE}
            title={TRANSPORT_FUEL_AVAILABLE ? undefined : "Fuel log recording coming soon"}
            aria-label={TRANSPORT_FUEL_AVAILABLE ? "Fuel Log" : "Fuel Log (coming soon)"}
          >
            <Fuel sx={{ mr: 1, height: 16, width: 16 }} />Fuel Log
          </Button>
          <Button
            onClick={() => setIsTripDialogOpen(true)}
            disabled={!TRANSPORT_TRIPS_AVAILABLE}
            title={TRANSPORT_TRIPS_AVAILABLE ? undefined : "Trip scheduling coming soon"}
            aria-label={TRANSPORT_TRIPS_AVAILABLE ? "Schedule Trip" : "Schedule Trip (coming soon)"}
          >
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Schedule Trip
          </Button>
        </Box>
      </Box>

      {/* Service Alert */}
      {stats?.needsService && stats.needsService > 0 && (
        <Card sx={{ borderColor: 'warning.light', bgcolor: 'warning.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.needsService} Vehicle{stats.needsService > 1 ? "s" : ""} Need Service
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              size="sm"
              variant="outline"
              sx={{ bgcolor: 'background.paper' }}
              onClick={() => setActiveTab("fleet")}
            >
              View Details
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16 }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{statsLoading ? "..." : stat.value}</Box>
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

        <TransportTabContent
          vehicles={vehicles}
          vehiclesLoading={vehiclesLoading}
          routes={routes}
          trips={trips}
          fuelLogs={fuelLogs}
          getStatusBadge={getStatusBadge}
          formatCurrency={formatCurrency}
          onUpdateTripStatus={(tripId, status) => updateTripStatusMutation.mutate({ tripId, status })}
        />
      </Tabs>

      <ScheduleTripDialog
        open={isTripDialogOpen}
        onOpenChange={setIsTripDialogOpen}
        newTrip={newTrip}
        setNewTrip={setNewTrip}
        vehicles={vehicles}
        routes={routes}
        onSchedule={handleScheduleTrip}
        isPending={scheduleTripMutation.isPending}
      />
    </Box>
  );
}
