import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BuildIcon from "@mui/icons-material/Build";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

import {
  useMaintenanceStats,
  useMaintenanceRequests,
  useFacilities,
  useCreateMaintenanceRequest,
  useUpdateMaintenanceRequestStatus,
  CreateMaintenanceRequestInput,
  MAINTENANCE_WRITE_AVAILABLE,
} from "@/hooks/useMaintenance";

import Box from "@mui/material/Box";
import { WorkOrderDialog } from "./WorkOrderDialog";
import { WorkOrdersTab, FacilitiesTab, ScheduleTab, SuppliesTab } from "./MaintenanceTabContent";
import { ErrorState } from "@/components/shared/ErrorState";

export default function MaintenanceDashboard() {
  const [activeTab, setActiveTab] = useState("requests");
  const [isWorkOrderDialogOpen, setIsWorkOrderDialogOpen] = useState(false);
  const [newWorkOrder, setNewWorkOrder] = useState<CreateMaintenanceRequestInput>({
    title: "",
    category: "",
    priority: "normal",
    location: "",
    description: "",
  });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useMaintenanceStats();
  const { data: requests, isLoading: requestsLoading, error: requestsError, refetch: refetchRequests } = useMaintenanceRequests(30);
  const { data: facilities, error: facilitiesError, refetch: refetchFacilities } = useFacilities();

  const createWorkOrderMutation = useCreateMaintenanceRequest();
  const updateStatusMutation = useUpdateMaintenanceRequestStatus();
  // INV-TRUTH-001: maintenance read failures are not zero work orders and do
  // not prove that the request/facility lists are genuinely empty.
  const readError = statsError || requestsError || facilitiesError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchRequests(), refetchFacilities()])} />;


  const handleCreateWorkOrder = () => {
    createWorkOrderMutation.mutate(newWorkOrder, {
      onSuccess: () => {
        setIsWorkOrderDialogOpen(false);
        setNewWorkOrder({ title: "", category: "", priority: "normal", location: "", description: "" });
      },
    });
  };

  const statCards = [
    { label: "Pending", value: stats?.pending || 0, icon: AccessTimeIcon, color: "warning.main" },
    { label: "In Progress", value: stats?.inProgress || 0, icon: BuildIcon, color: "info.main" },
    { label: "Completed (Month)", value: stats?.completedThisMonth || 0, icon: CheckCircleIcon, color: "success.main" },
    { label: "Urgent", value: stats?.urgent || 0, icon: WarningIcon, color: "error.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Maintenance Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Work orders, facility maintenance, and repairs
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => setActiveTab("facilities")}>
            <ApartmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Facilities
          </Button>
          <Button
            onClick={() => setIsWorkOrderDialogOpen(true)}
            disabled={!MAINTENANCE_WRITE_AVAILABLE}
            title={MAINTENANCE_WRITE_AVAILABLE ? undefined : "Work order creation coming soon"}
            aria-label={MAINTENANCE_WRITE_AVAILABLE ? "New Work Order" : "New Work Order (coming soon)"}
          >
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Work Order
          </Button>
        </Box>
      </Box>

      {/* Urgent Alert */}
      {stats?.urgent && stats.urgent > 0 && (
        <Card sx={{ bgcolor: 'error.light', borderColor: 'error.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.urgent} Urgent Request{stats.urgent > 1 ? "s" : ""} Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button
              size="sm"
              variant="outline"
              sx={{ bgcolor: 'background.paper' }}
              onClick={() => setActiveTab("requests")}
            >
              View Urgent Requests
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
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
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
          <TabsTrigger value="requests">Work Orders</TabsTrigger>
          <TabsTrigger value="facilities">Facilities</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Supplies</TabsTrigger>
        </TabsList>

        <WorkOrdersTab
          requests={requests}
          requestsLoading={requestsLoading}
          onUpdateStatus={updateStatusMutation.mutate}
        />
        <FacilitiesTab facilities={facilities} />
        <ScheduleTab />
        <SuppliesTab />
      </Tabs>

      <WorkOrderDialog
        open={isWorkOrderDialogOpen}
        onOpenChange={setIsWorkOrderDialogOpen}
        newWorkOrder={newWorkOrder}
        setNewWorkOrder={setNewWorkOrder}
        onCreate={handleCreateWorkOrder}
        isPending={createWorkOrderMutation.isPending}
      />
    </Box>
  );
}
