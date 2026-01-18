import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InventoryIcon from "@mui/icons-material/Inventory";
import ScienceIcon from "@mui/icons-material/Science";
import SearchIcon from "@mui/icons-material/Search";
import WarningIcon from "@mui/icons-material/Warning";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import {
  useLabStats, useLabEquipment, useLabMaintenance, useLabChemicals,
  useUpdateEquipmentStatus, useScheduleLabMaintenance, useCompleteLabMaintenance,
  LabEquipment, LabMaintenance, LabChemical, CreateMaintenanceInput,
} from "@/hooks/useLabTech";
import { useTranslation } from "react-i18next";

export default function LabTechnicianDashboard() {
  const { t } = useTranslation('pages');
  const [activeTab, setActiveTab] = useState("equipment");
  const [searchTerm, setSearchTerm] = useState("");
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [newMaintenance, setNewMaintenance] = useState<CreateMaintenanceInput>({ equipmentId: "", type: "routine", description: "", scheduledDate: "" });

  const { data: stats, isLoading, error: statsError } = useLabStats();
  const { data: equipment, isLoading: equipmentLoading, error: equipmentError } = useLabEquipment(searchTerm);
  const { data: maintenanceSchedule, error: maintenanceScheduleError } = useLabMaintenance();
  const { data: chemicals, error: chemicalsError } = useLabChemicals();

  const updateStatusMutation = useUpdateEquipmentStatus();
  const scheduleMutation = useScheduleLabMaintenance();
  const completeMutation = useCompleteLabMaintenance();

  const handleSchedule = () => {
    scheduleMutation.mutate(newMaintenance, { onSuccess: () => { setIsMaintenanceDialogOpen(false); setNewMaintenance({ equipmentId: "", type: "routine", description: "", scheduledDate: "" }); } });
  };

  const getStatusBadge = (status: string) => {
    switch (status) { case "operational": return <Badge className="bg-green-100 text-green-800">Operational</Badge>; case "under_maintenance": return <Badge className="bg-yellow-100 text-yellow-800">Maintenance</Badge>; case "out_of_order": return <Badge className="bg-red-100 text-red-800">Out of Order</Badge>; default: return <Badge variant="secondary">{status}</Badge>; }
  };

  const statCards = [
    { label: "Total Equipment", value: stats?.totalEquipment || 0, icon: ScienceIcon, color: "text-blue-600" },
    { label: "Operational", value: stats?.operational || 0, icon: CheckCircleIcon, color: "text-green-600" },
    { label: "Pending Maintenance", value: stats?.pendingMaintenance || 0, icon: BuildIcon, color: "text-orange-600" },
    { label: "Low Stock Items", value: stats?.lowStock || 0, icon: WarningIcon, color: "text-red-600" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-start">
        <div><h1 className="text-3xl font-bold tracking-tight">Lab Technician Dashboard</h1><p className="text-muted-foreground">Equipment management, maintenance scheduling, and inventory tracking</p></div>
        <div className="flex gap-2"><Button variant="outline"><InventoryIcon className="mr-2 h-4 w-4" />Inventory Report</Button><Button onClick={() => setIsMaintenanceDialogOpen(true)}><AddIcon className="mr-2 h-4 w-4" />Schedule Maintenance</Button></div>
      </div>

      {stats?.lowStock && stats.lowStock > 0 && (<Card className="border-orange-200 bg-orange-50"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-orange-800"><WarningIcon className="h-5 w-5" />{stats.lowStock} Item{stats.lowStock > 1 ? "s" : ""} Running Low</CardTitle></CardHeader><CardContent><Button size="sm" variant="outline" className="bg-white" onClick={() => setActiveTab("inventory")}>View Inventory</Button></CardContent></Card>)}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">{statCards.map((stat) => (<Card key={stat.label}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{stat.label}</CardTitle><stat.icon className={`h-4 w-4 ${stat.color}`} /></CardHeader><CardContent><div className="text-2xl font-bold">{isLoading ? "..." : stat.value}</div></CardContent></Card>))}</div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="equipment">Equipment</TabsTrigger><TabsTrigger value="maintenance">Maintenance</TabsTrigger><TabsTrigger value="inventory">Chemical Inventory</TabsTrigger><TabsTrigger value="safety">Safety</TabsTrigger></TabsList>

        <TabsContent value="equipment" className="space-y-4">
          <Card><CardHeader><div className="flex justify-between items-center"><div><CardTitle className="flex items-center gap-2"><ScienceIcon className="h-5 w-5" />Lab Equipment</CardTitle><CardDescription>Track and manage laboratory equipment</CardDescription></div><div className="relative"><SearchIcon className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search equipment..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-8 w-72" /></div></div></CardHeader>
            <CardContent>{equipmentLoading ? (<p>Loading equipment...</p>) : equipment && equipment.length > 0 ? (<div className="space-y-3">{equipment.map((item: LabEquipment) => (<div key={item.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50"><div><div className="flex items-center gap-2"><h4 className="font-medium">{item.name}</h4>{getStatusBadge(item.status)}</div><p className="text-sm text-muted-foreground">Asset: {item.asset_code} • Lab: {item.location || "Not specified"}</p>{item.last_maintenance && (<p className="text-xs text-muted-foreground">Last maintenance: {format(new Date(item.last_maintenance), "PP")}</p>)}</div><Select value={item.status} onValueChange={(value) => updateStatusMutation.mutate({ equipmentId: item.id, status: value as LabEquipment['status'] })}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="operational">Operational</SelectItem><SelectItem value="under_maintenance">Under Maintenance</SelectItem><SelectItem value="out_of_order">Out of Order</SelectItem></SelectContent></Select></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><ScienceIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>{searchTerm ? `No equipment found matching "${searchTerm}"` : "No equipment registered"}</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><BuildIcon className="h-5 w-5" />Maintenance Schedule</CardTitle><CardDescription>Upcoming and pending maintenance tasks</CardDescription></CardHeader>
            <CardContent>{maintenanceSchedule && maintenanceSchedule.length > 0 ? (<div className="space-y-3">{maintenanceSchedule.map((task: LabMaintenance) => (<div key={task.id} className={`flex items-center justify-between p-4 border rounded-lg ${task.status === "pending" ? "bg-yellow-50 border-yellow-200" : ""}`}><div><p className="font-medium">{task.lab_equipment?.name}</p><p className="text-sm text-muted-foreground">{task.type} • {task.lab_equipment?.asset_code}</p><p className="text-sm">{task.description}</p><p className="text-xs text-muted-foreground">Scheduled: {format(new Date(task.scheduled_date), "PP")}</p></div><div className="flex items-center gap-2">{task.status === "pending" ? (<Button size="sm" onClick={() => completeMutation.mutate(task.id)}><CheckCircleIcon className="h-4 w-4 mr-1" />Complete</Button>) : (<Badge variant="secondary">Completed</Badge>)}</div></div>))}</div>) : (<div className="text-center py-8 text-muted-foreground"><CheckCircleIcon className="h-12 w-12 mx-auto mb-2 text-green-500" /><p>No pending maintenance tasks</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><InventoryIcon className="h-5 w-5" />Chemical Inventory</CardTitle><CardDescription>Track chemical supplies and reagents</CardDescription></CardHeader>
            <CardContent>{chemicals && chemicals.length > 0 ? (<div className="space-y-3">{chemicals.map((chemical: LabChemical) => { const isLow = chemical.quantity < 10; return (<div key={chemical.id} className={`flex items-center justify-between p-4 border rounded-lg ${isLow ? "border-red-200 bg-red-50" : ""}`}><div><div className="flex items-center gap-2"><h4 className="font-medium">{chemical.name}</h4>{isLow && <Badge variant="destructive">Low Stock</Badge>}</div><p className="text-sm text-muted-foreground">{chemical.formula || "No formula"} • {chemical.category}</p>{chemical.hazard_class && (<p className="text-xs text-orange-600">⚠️ Hazard Class: {chemical.hazard_class}</p>)}</div><div className="text-right"><p className={`font-bold ${isLow ? "text-red-600" : ""}`}>{chemical.quantity} {chemical.unit}</p><p className="text-xs text-muted-foreground">{chemical.expiry_date ? `Expires: ${format(new Date(chemical.expiry_date), "PP")}` : "No expiry"}</p></div></div>); })}</div>) : (<div className="text-center py-8 text-muted-foreground"><InventoryIcon className="h-12 w-12 mx-auto mb-2 opacity-50" /><p>No chemicals in inventory</p></div>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="safety">
          <Card><CardHeader><CardTitle className="flex items-center gap-2"><WarningIcon className="h-5 w-5" />Safety & Compliance</CardTitle><CardDescription>Lab safety protocols and checklists</CardDescription></CardHeader>
            <CardContent><div className="grid gap-4 md:grid-cols-3"><Button variant="outline" className="h-20 flex-col"><AssignmentTurnedInIcon className="h-6 w-6 mb-2" />Safety Checklist</Button><Button variant="outline" className="h-20 flex-col"><WarningIcon className="h-6 w-6 mb-2" />Incident Report</Button><Button variant="outline" className="h-20 flex-col"><CalendarTodayIcon className="h-6 w-6 mb-2" />Safety Audit</Button></div><div className="mt-6"><h4 className="font-medium mb-3">Safety Reminders</h4><div className="space-y-2">{[{ icon: "🧪", text: "Always wear appropriate PPE in the lab" }, { icon: "🔥", text: "Know the location of fire extinguishers and safety showers" }, { icon: "⚠️", text: "Read MSDS before handling any chemical" }, { icon: "🚫", text: "Never eat, drink, or store food in the laboratory" }].map((reminder) => (<div key={reminder.text} className="flex items-center gap-2 p-3 border rounded-lg"><span className="text-xl">{reminder.icon}</span><p className="text-sm">{reminder.text}</p></div>))}</div></div></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isMaintenanceDialogOpen} onOpenChange={setIsMaintenanceDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Schedule Maintenance</DialogTitle><DialogDescription>Plan maintenance for laboratory equipment</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Equipment</label><Select value={newMaintenance.equipmentId} onValueChange={(value) => setNewMaintenance({ ...newMaintenance, equipmentId: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select equipment" /></SelectTrigger><SelectContent>{equipment?.map((item: LabEquipment) => (<SelectItem key={item.id} value={item.id}>{item.name} ({item.asset_code})</SelectItem>))}</SelectContent></Select></div>
            <div><label className="text-sm font-medium">Maintenance Type</label><Select value={newMaintenance.type} onValueChange={(value) => setNewMaintenance({ ...newMaintenance, type: value })}><SelectTrigger className="mt-1"><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="routine">Routine Check</SelectItem><SelectItem value="calibration">Calibration</SelectItem><SelectItem value="repair">Repair</SelectItem><SelectItem value="replacement">Part Replacement</SelectItem><SelectItem value="cleaning">Deep Cleaning</SelectItem></SelectContent></Select></div>
            <div><label className="text-sm font-medium">Scheduled Date</label><Input type="date" value={newMaintenance.scheduledDate} onChange={(e) => setNewMaintenance({ ...newMaintenance, scheduledDate: e.target.value })} className="mt-1" /></div>
            <div><label className="text-sm font-medium">Description</label><Textarea value={newMaintenance.description} onChange={(e) => setNewMaintenance({ ...newMaintenance, description: e.target.value })} placeholder="Maintenance details..." className="mt-1" /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>Cancel</Button><Button onClick={handleSchedule} disabled={scheduleMutation.isPending || !newMaintenance.equipmentId || !newMaintenance.scheduledDate}>{scheduleMutation.isPending ? "Scheduling..." : "Schedule"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
