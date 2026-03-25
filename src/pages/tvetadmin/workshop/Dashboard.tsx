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
import Box from "@mui/material/Box";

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
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" className="tracking-tight" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Workshop Supervisor Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Equipment inventory, maintenance, and workshop safety
          </Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline">
            <SecurityIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Safety Checklist
          </Button>
          <Button>
            <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Add Equipment
          </Button>
        </Box>
      </Box>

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
                {isLoading ? "..." : stat.value}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Maintenance Alert */}
      {maintenanceDue && maintenanceDue.length > 0 && (
        <Card className="border-orange-200" sx={{ bgcolor: 'warning.light' }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}>
              <WarningIcon sx={{ height: 20, width: 20 }} />
              {maintenanceDue.length} Equipment Due for Maintenance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {maintenanceDue.slice(0, 5).map((item: Equipment) => (
                <Badge key={item.id} variant="outline" sx={{ bgcolor: 'background.paper' }}>
                  {item.name} - Due: {item.next_maintenance_date}
                </Badge>
              ))}
              {maintenanceDue.length > 5 && (
                <Badge variant="outline" sx={{ bgcolor: 'background.paper' }}>
                  +{maintenanceDue.length - 5} more
                </Badge>
              )}
            </Box>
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

        <TabsContent value="equipment" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card>
            <CardHeader>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <CardTitle>Equipment Inventory</CardTitle>
                  <CardDescription>Manage workshop tools and machinery</CardDescription>
                </div>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Box sx={{ position: 'relative' }}>
                    <SearchIcon className="top-2.5" sx={{ position: 'absolute', left: 8, height: 16, width: 16, color: 'text.secondary' }} />
                    <Input
                      placeholder="Search equipment..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      sx={{ pl: 4, width: 256 }}
                    />
                  </Box>
                </Box>
              </Box>
            </CardHeader>
            <CardContent>
              {equipmentLoading ? (
                <p>Loading equipment...</p>
              ) : equipment && equipment.length > 0 ? (
                <Box sx={{ overflowX: 'auto' }}>
                  <table sx={{ width: '100%' }}>
                    <thead>
                      <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Equipment</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Code</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Category</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Status</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Condition</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Location</th>
                        <th sx={{ textAlign: 'left', py: 1, px: 2 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {equipment.map((item: Equipment) => (
                        <tr key={item.id} className="hover:bg-muted/50" sx={{ borderBottom: 1, borderColor: 'divider' }}>
                          {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- td element, not a control */}
                          <td sx={{ py: 1.5, px: 2 }}>
                            <div>
                              <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                {item.brand} {item.model}
                              </Box>
                            </div>
                          </td>
                          <td sx={{ py: 1.5, px: 2 }}>{item.equipment_code}</td>
                          <td sx={{ py: 1.5, px: 2 }}>{item.category}</td>
                          <td sx={{ py: 1.5, px: 2 }}>
                            <Badge className={getStatusColor(item.status)}>
                              {item.status?.replace("_", " ")}
                            </Badge>
                          </td>
                          <td sx={{ py: 1.5, px: 2 }}>
                            <span className={`font-medium ${getConditionColor(item.condition)}`}>
                              {item.condition}
                            </span>
                          </td>
                          <td sx={{ py: 1.5, px: 2 }}>{item.location}</td>
                          <td sx={{ py: 1.5, px: 2 }}>
                            <Box sx={{ display: 'flex', gap: 0.5 }}>
                              <Button
                                variant="ghost"
                                size="sm"
                                aria-label={`Log maintenance for ${item.name}`}
                                onClick={() => {
                                  setSelectedEquipment(item);
                                  setIsMaintenanceDialogOpen(true);
                                }}
                              >
                                <BuildIcon sx={{ height: 16, width: 16 }} />
                                <span className="sr-only">Log maintenance</span>
                              </Button>
                            </Box>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                  <p>No equipment found</p>
                  <Button variant="link">Add your first equipment</Button>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CalendarTodayIcon sx={{ height: 20, width: 20 }} />
                Maintenance Schedule
              </CardTitle>
              <CardDescription>Upcoming and overdue maintenance tasks</CardDescription>
            </CardHeader>
            <CardContent>
              {maintenanceDue && maintenanceDue.length > 0 ? (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {maintenanceDue.map((item: Equipment) => (
                    <Box
                      key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                      <div>
                        <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Due: {item.next_maintenance_date} • Last: {item.last_maintenance_date || "Never"}
                        </Box>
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
                    </Box>
                  ))}
                </Box>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                  <CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} />
                  <p>All equipment is up to date!</p>
                </Box>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="usage">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AssignmentTurnedInIcon sx={{ height: 20, width: 20 }} />
                Equipment Usage Log
              </CardTitle>
              <CardDescription>Track equipment checkout and returns</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <AssignmentTurnedInIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                <p>Usage log tracking active</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>Checkout equipment to students for practical sessions</Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="safety">
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <SecurityIcon sx={{ height: 20, width: 20 }} />
                Safety Checklist
              </CardTitle>
              <CardDescription>Daily workshop safety verification</CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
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
                  <Box key={item} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                    <Box component="input" 
                      type="checkbox" 
                      id={`safety-check-${index}`}
                      sx={{ height: 20, width: 20 }} 
                      aria-label={item}
                    />
                    <label htmlFor={`safety-check-${index}`}>{item}</label>
                  </Box>
                ))}
                <Button sx={{ width: '100%', mt: 2 }}>
                  <CheckCircleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Submit Daily Safety Check
                </Button>
              </Box>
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
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <label htmlFor="maintenance-notes" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maintenance Notes</label>
              <Textarea
                id="maintenance-notes"
                value={maintenanceNotes}
                onChange={(e) => setMaintenanceNotes(e.target.value)}
                placeholder="Describe the maintenance performed..."
                sx={{ mt: 0.5 }}
              />
            </div>
          </Box>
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
    </Box>
  );
}
