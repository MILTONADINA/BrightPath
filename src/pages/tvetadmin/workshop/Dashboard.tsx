import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InventoryIcon from "@mui/icons-material/Inventory";
import SearchIcon from "@mui/icons-material/Search";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { useAuth } from "@/contexts/AuthContext";
import { useTVETWorkshopStats, useTVETEquipment, useLogEquipmentMaintenance, type Equipment } from "@/hooks/useTvet";
// Mutations use hooks which call API functions - no direct Supabase import needed
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function WorkshopSupervisorDashboard() {
  const { t } = useTranslation('pages');
  const { tenantId, error: authError } = useAuth();
  const [activeTab, setActiveTab] = useState("equipment");
  const [searchTerm, setSearchTerm] = useState("");
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [maintenanceNotes, setMaintenanceNotes] = useState("");

  // Use hooks instead of inline queries
  const { data: stats, isLoading, error: statsError } = useTVETWorkshopStats(tenantId);
  const { data: equipment, isLoading: equipmentLoading, error: equipmentError } = useTVETEquipment(tenantId);

  // Filter equipment by search term client-side
  const filteredEquipment = equipment?.filter(item => 
    !searchTerm || 
    item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.equipment_code?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get maintenance due items from equipment data
  const today = new Date().toISOString().split("T")[0];
  const maintenanceDue = equipment?.filter(item => 
    item.next_maintenance_date && item.next_maintenance_date <= today
  );

  // Use mutation hook for logging maintenance
  const logMaintenanceMutation = useLogEquipmentMaintenance();

  // Wrapper to handle dialog state after mutation
  const handleLogMaintenance = (equipmentId: string, notes: string) => {
    logMaintenanceMutation.mutate(
      { equipmentId, notes },
      {
        onSuccess: () => {
          setIsMaintenanceDialogOpen(false);
          setMaintenanceNotes("");
          setSelectedEquipment(null);
        },
      }
    );
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "available":
        return "bg-green-100 text-green-800";
      case "in_use":
        return "bg-blue-100 text-blue-800";
      case "maintenance":
        return "bg-yellow-100 text-yellow-800";
      case "repair":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getConditionColor = (condition: string) => {
    switch (condition) {
      case "excellent":
        return "text-green-600";
      case "good":
        return "text-blue-600";
      case "fair":
        return "text-yellow-600";
      case "poor":
        return "text-orange-600";
      case "non_functional":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  const statCards = [
    { label: "Total Equipment", value: stats?.total || 0, icon: InventoryIcon, color: "text-blue-600" },
    { label: "Available", value: stats?.available || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "In Use", value: stats?.inUse || 0, icon: BuildIcon, color: "text-purple-600" },
    { label: "Needs Attention", value: (stats?.maintenance || 0) + (stats?.needsRepair || 0), icon: WarningIcon, color: "text-orange-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Workshop Supervisor Dashboard</h1>
          <p className="text-muted-foreground">
            Equipment inventory, maintenance, and workshop safety
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <SecurityIcon className="mr-2 h-4 w-4" />
            Safety Checklist
          </Button>
          <Button>
            <AddIcon className="mr-2 h-4 w-4" />
            Add Equipment
          </Button>
        </div>
      </div>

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
                {isLoading ? "..." : stat.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Maintenance Alert */}
      {maintenanceDue && maintenanceDue.length > 0 && (
        <Card className="border-orange-200 bg-orange-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <WarningIcon className="h-5 w-5" />
              {maintenanceDue.length} Equipment Due for Maintenance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {maintenanceDue.slice(0, 5).map((item: Equipment) => (
                <Badge key={item.id} variant="outline" className="bg-white">
                  {item.name} - Due: {item.next_maintenance_date}
                </Badge>
              ))}
              {maintenanceDue.length > 5 && (
                <Badge variant="outline" className="bg-white">
                  +{maintenanceDue.length - 5} more
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="equipment">Equipment Inventory</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance Schedule</TabsTrigger>
          <TabsTrigger value="usage">Usage Log</TabsTrigger>
          <TabsTrigger value="safety">Safety</TabsTrigger>
        </TabsList>

        <TabsContent value="equipment" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>Equipment Inventory</CardTitle>
                  <CardDescription>Manage workshop tools and machinery</CardDescription>
                </div>
                <div className="flex gap-2">
                  <div className="relative">
                    <SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search equipment..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-8 w-64"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {equipmentLoading ? (
                <p>Loading equipment...</p>
              ) : equipment && equipment.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-4">Equipment</th>
                        <th className="text-left py-2 px-4">Code</th>
                        <th className="text-left py-2 px-4">Category</th>
                        <th className="text-left py-2 px-4">Status</th>
                        <th className="text-left py-2 px-4">Condition</th>
                        <th className="text-left py-2 px-4">Location</th>
                        <th className="text-left py-2 px-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {equipment.map((item: Equipment) => (
                        <tr key={item.id} className="border-b hover:bg-muted/50">
                          {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- td element, not a control */}
                          <td className="py-3 px-4">
                            <div>
                              <p className="font-medium">{item.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {item.brand} {item.model}
                              </p>
                            </div>
                          </td>
                          <td className="py-3 px-4">{item.equipment_code}</td>
                          <td className="py-3 px-4">{item.category}</td>
                          <td className="py-3 px-4">
                            <Badge className={getStatusColor(item.status)}>
                              {item.status?.replace("_", " ")}
                            </Badge>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`font-medium ${getConditionColor(item.condition)}`}>
                              {item.condition}
                            </span>
                          </td>
                          <td className="py-3 px-4">{item.location}</td>
                          <td className="py-3 px-4">
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Log maintenance for ${item.name}`}
                                onClick={() => {
                                  setSelectedEquipment(item);
                                  setIsMaintenanceDialogOpen(true);
                                }}
                              >
                                <BuildIcon className="h-4 w-4" />
                                <span className="sr-only">Log maintenance</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <InventoryIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                  <p>No equipment found</p>
                  <Button variant="link">Add your first equipment</Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarTodayIcon className="h-5 w-5" />
                Maintenance Schedule
              </CardTitle>
              <CardDescription>Upcoming and overdue maintenance tasks</CardDescription>
            </CardHeader>
            <CardContent>
              {maintenanceDue && maintenanceDue.length > 0 ? (
                <div className="space-y-3">
                  {maintenanceDue.map((item: Equipment) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-sm text-muted-foreground">
                          Due: {item.next_maintenance_date} • Last: {item.last_maintenance_date || "Never"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setSelectedEquipment(item);
                          setIsMaintenanceDialogOpen(true);
                        }}
                      >
                        Log Maintenance
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" />
                  <p>All equipment is up to date!</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usage">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AssignmentTurnedInIcon className="h-5 w-5" />
                Equipment Usage Log
              </CardTitle>
              <CardDescription>Track equipment checkout and returns</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <AssignmentTurnedInIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Usage log tracking active</p>
                <p className="text-sm">Checkout equipment to students for practical sessions</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="safety">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <SecurityIcon className="h-5 w-5" />
                Safety Checklist
              </CardTitle>
              <CardDescription>Daily workshop safety verification</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  "Fire extinguishers accessible and charged",
                  "First aid kit fully stocked",
                  "Emergency exits clear and marked",
                  "Ventilation systems operational",
                  "Protective equipment available",
                  "Machine guards in place",
                  "Electrical panels accessible",
                  "Spill kits available",
                ].map((item, index) => (
                  <div key={item} className="flex items-center gap-3 p-3 border rounded-lg">
                    <input 
                      type="checkbox" 
                      id={`safety-check-${index}`}
                      className="h-5 w-5" 
                      aria-label={item}
                    />
                    <label htmlFor={`safety-check-${index}`}>{item}</label>
                  </div>
                ))}
                <Button className="w-full mt-4">
                  <CheckCircleIcon className="mr-2 h-4 w-4" />
                  Submit Daily Safety Check
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Maintenance Dialog */}
      <Dialog open={isMaintenanceDialogOpen} onOpenChange={setIsMaintenanceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Maintenance</DialogTitle>
            <DialogDescription>
              Record maintenance for {selectedEquipment?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label htmlFor="maintenance-notes" className="text-sm font-medium">Maintenance Notes</label>
              <Textarea
                id="maintenance-notes"
                value={maintenanceNotes}
                onChange={(e) => setMaintenanceNotes(e.target.value)}
                placeholder="Describe the maintenance performed..."
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedEquipment) {
                  handleLogMaintenance(selectedEquipment.id, maintenanceNotes);
                }
              }}
              disabled={logMaintenanceMutation.isPending}
            >
              {logMaintenanceMutation.isPending ? "Saving..." : "Log Maintenance"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
