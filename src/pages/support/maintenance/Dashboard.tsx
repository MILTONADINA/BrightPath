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
        return <Badge className="bg-green-100 text-green-800">Completed</Badge>;
      case "in_progress":
        return <Badge className="bg-blue-100 text-blue-800">In Progress</Badge>;
      case "pending":
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case "on_hold":
        return <Badge className="bg-gray-100 text-gray-800">On Hold</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "urgent":
        return <Badge variant="destructive">Urgent</Badge>;
      case "high":
        return <Badge className="bg-orange-100 text-orange-800">High</Badge>;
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
        return <LightbulbIcon className="h-4 w-4" />;
      case "plumbing":
        return <Droplets className="h-4 w-4" />;
      case "hvac":
        return <ThermometerSun className="h-4 w-4" />;
      case "structural":
        return <ApartmentIcon className="h-4 w-4" />;
      default:
        return <ConstructionIcon className="h-4 w-4" />;
    }
  };

  const statCards = [
    { label: "Pending", value: stats?.pending || 0, icon: AccessTimeIcon, color: "text-yellow-600" },
    { label: "In Progress", value: stats?.inProgress || 0, icon: BuildIcon, color: "text-blue-600" },
    { label: "Completed (Month)", value: stats?.completedThisMonth || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Urgent", value: stats?.urgent || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Maintenance Dashboard</h1>
          <p className="text-muted-foreground">
            Work orders, facility maintenance, and repairs
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <ApartmentIcon className="mr-2 h-4 w-4" />
            Facilities
          </Button>
          <Button onClick={() => setIsWorkOrderDialogOpen(true)}>
            <AddIcon className="mr-2 h-4 w-4" />
            New Work Order
          </Button>
        </div>
      </div>

      {/* Urgent Alert */}
      {stats?.urgent && stats.urgent > 0 && (
        <Card className="border-red-200 bg-red-50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-red-800">
              <WarningIcon className="h-5 w-5" />
              {stats.urgent} Urgent Request{stats.urgent > 1 ? "s" : ""} Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Button size="sm" variant="outline" className="bg-white">
              View Urgent Requests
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
          <TabsTrigger value="requests">Work Orders</TabsTrigger>
          <TabsTrigger value="facilities">Facilities</TabsTrigger>
          <TabsTrigger value="schedule">Schedule</TabsTrigger>
          <TabsTrigger value="inventory">Supplies</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BuildIcon className="h-5 w-5" />
                Work Orders
              </CardTitle>
              <CardDescription>Maintenance requests and repairs</CardDescription>
            </CardHeader>
            <CardContent>
              {requestsLoading ? (
                <p>Loading requests...</p>
              ) : requests && requests.length > 0 ? (
                <div className="space-y-3">
                  {requests.map((request: MaintenanceRequest) => (
                    <div
                      key={request.id}
                      className={`flex items-center justify-between p-4 border rounded-lg ${request.priority === "urgent" ? "border-red-200 bg-red-50" : ""}`}
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-1">{getCategoryIcon(request.category)}</div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-medium">{request.title}</h4>
                            {getStatusBadge(request.status)}
                            {getPriorityBadge(request.priority)}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {request.location} • {request.category}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(request.created_at), "PP")}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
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
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p className="font-medium">No pending work orders</p>
                  <p className="text-sm">All maintenance requests have been addressed</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="facilities">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ApartmentIcon className="h-5 w-5" />
                Facility Management
              </CardTitle>
              <CardDescription>Buildings and infrastructure</CardDescription>
            </CardHeader>
            <CardContent>
              {facilities && facilities.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {facilities.map((facility: Facility) => (
                    <div key={facility.id} className="border rounded-lg p-4">
                      <h4 className="font-medium">{facility.name}</h4>
                      <p className="text-sm text-muted-foreground">{facility.type}</p>
                      <div className="mt-2 text-sm space-y-1">
                        {facility.capacity && (
                          <p>Capacity: {facility.capacity}</p>
                        )}
                        {facility.building && (
                          <p className="text-muted-foreground">Building: {facility.building}</p>
                        )}
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Button size="sm" variant="outline" className="flex-1">
                          Inspect
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1">
                          History
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <ApartmentIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No facilities registered</p>
                </div>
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
              <div className="space-y-3">
                {[
                  { task: "HVAC Filter Replacement", frequency: "Monthly", nextDue: "Jan 15, 2026" },
                  { task: "Fire Extinguisher Inspection", frequency: "Quarterly", nextDue: "Jan 31, 2026" },
                  { task: "Electrical System Check", frequency: "Bi-annually", nextDue: "Feb 28, 2026" },
                  { task: "Roof Inspection", frequency: "Annually", nextDue: "Mar 15, 2026" },
                  { task: "Plumbing System Flush", frequency: "Quarterly", nextDue: "Jan 20, 2026" },
                ].map((item, index) => (
                  <div key={item.task} className="flex items-center justify-between p-4 border rounded-lg">
                    <div>
                      <p className="font-medium">{item.task}</p>
                      <p className="text-sm text-muted-foreground">{item.frequency}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">{item.nextDue}</Badge>
                    </div>
                  </div>
                ))}
              </div>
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
              <div className="grid gap-4 md:grid-cols-3">
                <Button variant="outline" className="h-20 flex-col">
                  <ConstructionIcon className="h-6 w-6 mb-2" />
                  Tools Inventory
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <LightbulbIcon className="h-6 w-6 mb-2" />
                  Electrical Supplies
                </Button>
                <Button variant="outline" className="h-20 flex-col">
                  <Droplets className="h-6 w-6 mb-2" />
                  Plumbing Supplies
                </Button>
              </div>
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
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Title</label>
              <Input
                value={newWorkOrder.title}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, title: e.target.value })}
                placeholder="Brief description of the issue"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Category</label>
              <Select
                value={newWorkOrder.category}
                onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, category: value })}
              >
                <SelectTrigger className="mt-1">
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
              <label className="text-sm font-medium">Priority</label>
              <Select
                value={newWorkOrder.priority}
                onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, priority: value as CreateMaintenanceRequestInput['priority'] })}
              >
                <SelectTrigger className="mt-1">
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
              <label className="text-sm font-medium">Location</label>
              <Input
                value={newWorkOrder.location}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, location: e.target.value })}
                placeholder="Building/Room number"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={newWorkOrder.description}
                onChange={(e) => setNewWorkOrder({ ...newWorkOrder, description: e.target.value })}
                placeholder="Detailed description of the issue..."
                className="mt-1"
              />
            </div>
          </div>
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
    </div>
  );
}
