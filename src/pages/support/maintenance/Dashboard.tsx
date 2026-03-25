import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import ApartmentIcon from "@mui/icons-material/Apartment";
import BuildIcon from "@mui/icons-material/Build";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ConstructionIcon from "@mui/icons-material/Construction";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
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
  useMaintenanceStats,
  useMaintenanceRequests,
  useFacilities,
  useCreateMaintenanceRequest,
  useUpdateMaintenanceRequestStatus,
  MaintenanceRequest,
  Facility,
  CreateMaintenanceRequestInput,
} from "@/hooks/useMaintenance";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function MaintenanceDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("requests");
  const [isWorkOrderDialogOpen, setIsWorkOrderDialogOpen] = useState(false);
  const [newWorkOrder, setNewWorkOrder] = useState<CreateMaintenanceRequestInput>({
    title: "",
    category: "",
    priority: "normal",
    location: "",
    description: "",
  });

  // Use hooks instead of direct Supabase calls
  const { data: stats, isLoading: statsLoading, error: statsError } = useMaintenanceStats();
  const { data: requests, isLoading: requestsLoading, error: requestsError } = useMaintenanceRequests(30);
  const { data: facilities, error: facilitiesError } = useFacilities();
  
  const createWorkOrderMutation = useCreateMaintenanceRequest();
  const updateStatusMutation = useUpdateMaintenanceRequestStatus();

  const handleCreateWorkOrder = () => {
    createWorkOrderMutation.mutate(newWorkOrder, {
      onSuccess: () => {
        setIsWorkOrderDialogOpen(false);
        setNewWorkOrder({ title: "", category: "", priority: "normal", location: "", description: "" });
      },
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Completed</Badge>;
      case "in_progress":
        return <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>In Progress</Badge>;
      case "pending":
        return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Pending</Badge>;
      case "on_hold":
        return <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>On Hold</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "urgent":
        return <Badge variant="destructive">Urgent</Badge>;
      case "high":
        return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>High</Badge>;
      case "normal":
        return <Badge variant="outline">Normal</Badge>;
      case "low":
        return <Badge variant="secondary">Low</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "electrical":
        return <LightbulbIcon sx={{ height: 16, width: 16 }} />;
      case "plumbing":
        return <Droplets sx={{ height: 16, width: 16 }} />;
      case "hvac":
        return <ThermometerSun sx={{ height: 16, width: 16 }} />;
      case "structural":
        return <ApartmentIcon sx={{ height: 16, width: 16 }} />;
      default:
        return <ConstructionIcon sx={{ height: 16, width: 16 }} />;
    }
  };

  const statCards = [
    { label: "Pending", value: stats?.pending || 0, icon: AccessTimeIcon, color: "text-yellow-600" },
    { label: "In Progress", value: stats?.inProgress || 0, icon: BuildIcon, color: "text-blue-600" },
    { label: "Completed (Month)", value: stats?.completedThisMonth || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Urgent", value: stats?.urgent || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Maintenance Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Work orders, facility maintenance, and repairs
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <ApartmentIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Facilities
          </Button>
          <Button onClick={() => setIsWorkOrderDialogOpen(true)}>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            New Work Order
          </Button>
        </Box>
      </Box>

      {/* Urgent Alert */}
      {stats?.urgent && stats.urgent > 0 && (
        <Card className="border-red-200" sx={{ bgcolor: 'error.light' }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'error.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {stats.urgent} Urgent Request{stats.urgent > 1 ? "s" : ""} Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }}>
              View Urgent Requests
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
          <TabsTrigger value="requests">Work Orders</TabsTrigger>
          <TabsTrigger value="facilities">Facilities</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Supplies</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BuildIcon sx={{ height: 20, width: 20 }} />
                Work Orders
              </CardTitle>
              <CardDescription>Maintenance requests and repairs</CardDescription>
            </CardHeader>
            <CardContent>
              {requestsLoading ? (
                <p>Loading requests...</p>
              ) : requests && requests.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {requests.map((request: MaintenanceRequest) => (
                    <div
                      key={request.id}
                      className={`flex items-center justify-between p-4 border rounded-lg ${request.priority === "urgent" ? "border-red-200 bg-red-50" : ""}`}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                        <Box sx={{ mt: 0.5 }}>{getCategoryIcon(request.category)}</Box>
                        <div>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box component="h4" sx={{ fontWeight: 500 }}>{request.title}</Box>
                            {getStatusBadge(request.status)}
                            {getPriorityBadge(request.priority)}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {request.location} • {request.category}
                          </Box>
                          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            {format(new Date(request.created_at), "PP")}
                          </Box>
                        </div>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        {request.status === "pending" && (
                          <Button
                            size="sm"
                            onClick={() => updateStatusMutation.mutate({ requestId: request.id, status: "in_progress" })}
                          >
                            Start Work
                          </Button>
                        )}
                        {request.status === "in_progress" && (
                          <Button
                            size="sm"
                            onClick={() => updateStatusMutation.mutate({ requestId: request.id, status: "completed" })}
                          >
                            <CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
                            Complete
                          </Button>
                        )}
                      </Box>
                    </div>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
                  <Box component="p" sx={{ fontWeight: 500 }}>No pending work orders</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>All maintenance requests have been addressed</Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="facilities">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ApartmentIcon sx={{ height: 20, width: 20 }} />
                Facility Management
              </CardTitle>
              <CardDescription>Buildings and infrastructure</CardDescription>
            </CardHeader>
            <CardContent>
              {facilities && facilities.length > 0 ? (
                <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                  {facilities.map((facility: Facility) => (
                    <Box key={facility.id} sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 2 }}>
                      <Box component="h4" sx={{ fontWeight: 500 }}>{facility.name}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{facility.type}</Box>
                      <Box sx={{ mt: 1, fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {facility.capacity && (
                          <p>Capacity: {facility.capacity}</p>
                        )}
                        {facility.building && (
                          <Box component="p" sx={{ color: 'text.secondary' }}>Building: {facility.building}</Box>
                        )}
                      </Box>
                      <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                        <Button size="sm" variant="outline" sx={{ flex: 1 }}>
                          Inspect
                        </Button>
                        <Button size="sm" variant="outline" sx={{ flex: 1 }}>
                          History
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <ApartmentIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No facilities registered</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardHeader>
              <CardTitle>Preventive Maintenance Schedule</CardTitle>
              <CardDescription>Planned maintenance activities</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {[
                  { task: "HVAC Filter Replacement", frequency: "Monthly", nextDue: "Jan 15, 2026" },
                  { task: "Fire Extinguisher Inspection", frequency: "Quarterly", nextDue: "Jan 31, 2026" },
                  { task: "Electrical System Check", frequency: "Bi-annually", nextDue: "Feb 28, 2026" },
                  { task: "Roof Inspection", frequency: "Annually", nextDue: "Mar 15, 2026" },
                  { task: "Plumbing System Flush", frequency: "Quarterly", nextDue: "Jan 20, 2026" },
                ].map((item, index) => (
                  <Box key={item.task} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500 }}>{item.task}</Box>
                      <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.frequency}</Box>
                    </div>
                    <Box sx={{ textAlign: 'right' }}>
                      <Badge variant="outline">{item.nextDue}</Badge>
                    </Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card>
            <CardHeader>
              <CardTitle>Maintenance Supplies</CardTitle>
              <CardDescription>Tools and repair materials</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <ConstructionIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Tools Inventory
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <LightbulbIcon sx={{ height: 24, width: 24, mb: 1 }} />
                  Electrical Supplies
                </Button>
                <Button variant="outline" sx={{ height: 80, flexDirection: 'column' }}>
                  <Droplets sx={{ height: 24, width: 24, mb: 1 }} />
                  Plumbing Supplies
                </Button>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create Work Order Dialog */}
      <Dialog open={isWorkOrderDialogOpen} onOpenChange={setIsWorkOrderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Work Order</DialogTitle>
            <DialogDescription>Submit a new maintenance request</DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Title</label>
              <Input
                value={newWorkOrder.title}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, title: e.target.value })}
                placeholder="Brief description of the issue"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Category</label>
              <Select
                value={newWorkOrder.category}
                onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, category: value })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="electrical">Electrical</SelectItem>
                  <SelectItem value="plumbing">Plumbing</SelectItem>
                  <SelectItem value="hvac">HVAC</SelectItem>
                  <SelectItem value="structural">Structural</SelectItem>
                  <SelectItem value="carpentry">Carpentry</SelectItem>
                  <SelectItem value="painting">Painting</SelectItem>
                  <SelectItem value="general">General</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Priority</label>
              <Select
                value={newWorkOrder.priority}
                onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, priority: value as CreateMaintenanceRequestInput['priority'] })}
              >
                <SelectTrigger sx={{ mt: 0.5 }}>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Location</label>
              <Input
                value={newWorkOrder.location}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, location: e.target.value })}
                placeholder="Building/Room number"
                sx={{ mt: 0.5 }}
              />
            </div>
            <div>
              <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</label>
              <Textarea
                value={newWorkOrder.description}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, description: e.target.value })}
                placeholder="Detailed description of the issue..."
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsWorkOrderDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateWorkOrder}
              disabled={createWorkOrderMutation.isPending || !newWorkOrder.title || !newWorkOrder.category}
            >
              {createWorkOrderMutation.isPending ? "Creating..." : "Create Work Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
