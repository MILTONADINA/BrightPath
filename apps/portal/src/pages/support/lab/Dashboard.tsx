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

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDbDate } from "@/lib/db-calendar-date";
import {
  useLabStats, useLabEquipment, useLabMaintenance, useLabChemicals,
  useUpdateEquipmentStatus, useScheduleLabMaintenance, useCompleteLabMaintenance,
  LabEquipment, LabMaintenance, LabChemical, CreateMaintenanceInput,
} from "@/hooks/useLabTech";

import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { ErrorState } from "@/components/shared/ErrorState";
import {  } from "@mui/material";

export default function LabTechnicianDashboard() {

  const [activeTab, setActiveTab] = useState("equipment");
  const [searchTerm, setSearchTerm] = useState("");
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [newMaintenance, setNewMaintenance] = useState<CreateMaintenanceInput>({ equipmentId: "", type: "routine", description: "", scheduledDate: "" });

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useLabStats();
  const { data: equipment, isLoading: equipmentLoading, error: equipmentError, refetch: refetchEquipment } = useLabEquipment(searchTerm);
  const { data: maintenanceSchedule, error: maintenanceError, refetch: refetchMaintenance } = useLabMaintenance();
  const { data: chemicals, error: chemicalsError, refetch: refetchChemicals } = useLabChemicals();

  const updateStatusMutation = useUpdateEquipmentStatus();
  const scheduleMutation = useScheduleLabMaintenance();
  const completeMutation = useCompleteLabMaintenance();
  // INV-TRUTH-001: rejected lab reads are not zero assets/stock and cannot
  // support the success claim that no maintenance work is pending.
  const readError = statsError || equipmentError || maintenanceError || chemicalsError;
  if (readError) return <ErrorState error={readError} retry={() => void Promise.all([refetchStats(), refetchEquipment(), refetchMaintenance(), refetchChemicals()])} />;


  const handleSchedule = () => {
    scheduleMutation.mutate(newMaintenance, { onSuccess: () => { setIsMaintenanceDialogOpen(false); setNewMaintenance({ equipmentId: "", type: "routine", description: "", scheduledDate: "" }); } });
  };

  const getStatusBadge = (status: string) => {
    switch (status) { case "operational": return <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Operational</Badge>; case "under_maintenance": return <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Maintenance</Badge>; case "out_of_order": return <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Out of Order</Badge>; default: return <Badge variant="secondary">{status}</Badge>; }
  };

  const statCards = [
    { label: "Total Equipment", value: stats?.totalEquipment || 0, icon: ScienceIcon, color: "info.main" },
    { label: "Operational", value: stats?.operational || 0, icon: CheckCircleIcon, color: "success.main" },
    { label: "Pending Maintenance", value: stats?.pendingMaintenance || 0, icon: BuildIcon, color: "warning.main" },
    { label: "Low Stock Items", value: stats?.lowStock || 0, icon: WarningIcon, color: "error.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div><Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Lab Technician Dashboard</Box><Box component="p" sx={{ color: 'text.secondary' }}>Equipment management, maintenance scheduling, and inventory tracking</Box></div>
        <Box sx={{ display: 'flex', gap: 1 }}><Button variant="outline" onClick={() => setActiveTab("inventory")}><InventoryIcon sx={{ mr: 1, height: 16, width: 16 }} />Inventory Report</Button><Button onClick={() => setIsMaintenanceDialogOpen(true)}><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Schedule Maintenance</Button></Box>
      </Box>

      {stats?.lowStock && stats.lowStock > 0 && (<Card sx={{ bgcolor: 'warning.light', border: 1, borderColor: 'warning.light' }}><CardHeader sx={{ pb: 1 }}><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'warning.main' }}><WarningIcon sx={{ height: 20, width: 20 }} />{stats.lowStock} Item{stats.lowStock > 1 ? "s" : ""} Running Low</CardTitle></CardHeader><CardContent><Button size="sm" variant="outline" sx={{ bgcolor: 'background.paper' }} onClick={() => setActiveTab("inventory")}>View Inventory</Button></CardContent></Card>)}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(4, 1fr)' } }}>{statCards.map((stat) => (<Card key={stat.label}><CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}><CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle><stat.icon sx={{ fontSize: 16, color: stat.color }} /></CardHeader><CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box></CardContent></Card>))}</Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList><TabsTrigger value="equipment">Equipment</TabsTrigger><TabsTrigger value="maintenance">Maintenance</TabsTrigger><TabsTrigger value="inventory">Chemical Inventory</TabsTrigger><TabsTrigger value="safety">Safety</TabsTrigger></TabsList>

        <TabsContent value="equipment" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Card><CardHeader><Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><div><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><ScienceIcon sx={{ height: 20, width: 20 }} />Lab Equipment</CardTitle><CardDescription>Track and manage laboratory equipment</CardDescription></div><Box sx={{ position: 'relative' }}><SearchIcon sx={{ position: 'absolute', left: 8, top: 10, fontSize: 16, color: 'text.secondary' }} /><Input placeholder="Search equipment..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} sx={{ pl: 4, width: 288 }} /></Box></Box></CardHeader>
            <CardContent>{equipmentLoading ? (<p>Loading equipment...</p>) : equipment && equipment.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{equipment.map((item: LabEquipment) => (<Box key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', '&:hover': { bgcolor: 'action.hover' } }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{item.name}</Box>{getStatusBadge(item.status)}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Asset: {item.asset_code} • Lab: {item.location || "Not specified"}</Box>{item.last_maintenance && (<Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Last maintenance: {formatDbDate(item.last_maintenance, "PP")}</Box>)}</div><Select value={item.status} onValueChange={(value) => updateStatusMutation.mutate({ equipmentId: item.id, status: value as LabEquipment['status'] })}><SelectTrigger sx={{ width: 160 }}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="operational">Operational</SelectItem><SelectItem value="under_maintenance">Under Maintenance</SelectItem><SelectItem value="out_of_order">Out of Order</SelectItem></SelectContent></Select></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><ScienceIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>{searchTerm ? `No equipment found matching "${searchTerm}"` : "No equipment registered"}</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maintenance">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><BuildIcon sx={{ height: 20, width: 20 }} />Maintenance Schedule</CardTitle><CardDescription>Upcoming and pending maintenance tasks</CardDescription></CardHeader>
            <CardContent>{maintenanceSchedule && maintenanceSchedule.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{maintenanceSchedule.map((task: LabMaintenance) => (<Box key={task.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderRadius: '8px', borderColor: task.status === "pending" ? 'warning.light' : 'divider', bgcolor: task.status === "pending" ? (t) => alpha(t.palette.warning.main, 0.08) : 'transparent' }}><div><Box component="p" sx={{ fontWeight: 500 }}>{task.lab_equipment?.name}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{task.type} • {task.lab_equipment?.asset_code}</Box><Box component="p" sx={{ fontSize: '0.875rem' }}>{task.description}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Scheduled: {formatDbDate(task.scheduled_date, "PP")}</Box></div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>{task.status === "pending" ? (<Button size="sm" onClick={() => completeMutation.mutate(task.id)}><CheckCircleIcon sx={{ height: 16, width: 16, mr: 0.5 }} />Complete</Button>) : (<Badge variant="secondary">Completed</Badge>)}</Box></Box>))}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><CheckCircleIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, color: 'success.main' }} /><p>No pending maintenance tasks</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><InventoryIcon sx={{ height: 20, width: 20 }} />Chemical Inventory</CardTitle><CardDescription>Track chemical supplies and reagents</CardDescription></CardHeader>
            <CardContent>{chemicals && chemicals.length > 0 ? (<Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>{chemicals.map((chemical: LabChemical) => { const isLow = chemical.quantity < 10; return (<Box key={chemical.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderRadius: '8px', borderColor: isLow ? 'error.light' : 'divider', bgcolor: isLow ? (t) => alpha(t.palette.error.main, 0.08) : 'transparent' }}><div><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Box component="h4" sx={{ fontWeight: 500 }}>{chemical.name}</Box>{isLow && <Badge variant="destructive">Low Stock</Badge>}</Box><Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{chemical.formula || "No formula"} • {chemical.category}</Box>{chemical.hazard_class && (<Box component="p" sx={{ fontSize: '0.75rem', color: 'warning.main' }}>⚠️ Hazard Class: {chemical.hazard_class}</Box>)}</div><Box sx={{ textAlign: 'right' }}><Box component="p" sx={{ fontWeight: 700, color: isLow ? 'error.main' : 'text.primary' }}>{chemical.quantity} {chemical.unit}</Box><Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{chemical.expiry_date ? `Expires: ${formatDbDate(chemical.expiry_date, "PP")}` : "No expiry"}</Box></Box></Box>); })}</Box>) : (<Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}><InventoryIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} /><p>No chemicals in inventory</p></Box>)}</CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="safety">
          <Card><CardHeader><CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><WarningIcon sx={{ height: 20, width: 20 }} />Safety &amp; Compliance</CardTitle><CardDescription>Lab safety protocols and checklists</CardDescription></CardHeader>
            <CardContent><Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}><Button variant="outline" disabled title="Safety tooling coming soon" aria-label="Safety Checklist (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><AssignmentTurnedInIcon sx={{ height: 24, width: 24, mb: 1 }} />Safety Checklist</Button><Button variant="outline" disabled title="Safety tooling coming soon" aria-label="Incident Report (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><WarningIcon sx={{ height: 24, width: 24, mb: 1 }} />Incident Report</Button><Button variant="outline" disabled title="Safety tooling coming soon" aria-label="Safety Audit (coming soon)" sx={{ height: 80, flexDirection: 'column' }}><CalendarTodayIcon sx={{ height: 24, width: 24, mb: 1 }} />Safety Audit</Button></Box><Box sx={{ mt: 3 }}><Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>Safety Reminders</Box><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>{[{ icon: "🧪", text: "Always wear appropriate PPE in the lab" }, { icon: "🔥", text: "Know the location of fire extinguishers and safety showers" }, { icon: "⚠️", text: "Read MSDS before handling any chemical" }, { icon: "🚫", text: "Never eat, drink, or store food in the laboratory" }].map((reminder) => (<Box key={reminder.text} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}><Box component="span" sx={{ fontSize: '1.25rem' }}>{reminder.icon}</Box><Box component="p" sx={{ fontSize: '0.875rem' }}>{reminder.text}</Box></Box>))}</Box></Box></CardContent>

          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isMaintenanceDialogOpen} onOpenChange={setIsMaintenanceDialogOpen}>
        <DialogContent><DialogHeader><DialogTitle>Schedule Maintenance</DialogTitle><DialogDescription>Plan maintenance for laboratory equipment</DialogDescription></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Equipment</Box><Select value={newMaintenance.equipmentId} onValueChange={(value) => setNewMaintenance({ ...newMaintenance, equipmentId: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select equipment" /></SelectTrigger><SelectContent>{equipment?.map((item: LabEquipment) => (<SelectItem key={item.id} value={item.id}>{item.name} ({item.asset_code})</SelectItem>))}</SelectContent></Select></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maintenance Type</Box><Select value={newMaintenance.type} onValueChange={(value) => setNewMaintenance({ ...newMaintenance, type: value })}><SelectTrigger sx={{ mt: 0.5 }}><SelectValue placeholder="Select type" /></SelectTrigger><SelectContent><SelectItem value="routine">Routine Check</SelectItem><SelectItem value="calibration">Calibration</SelectItem><SelectItem value="repair">Repair</SelectItem><SelectItem value="replacement">Part Replacement</SelectItem><SelectItem value="cleaning">Deep Cleaning</SelectItem></SelectContent></Select></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Scheduled Date</Box><Input type="date" value={newMaintenance.scheduledDate} onChange={(e) => setNewMaintenance({ ...newMaintenance, scheduledDate: e.target.value })} sx={{ mt: 0.5 }} /></div>
            <div><Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</Box><Textarea value={newMaintenance.description} onChange={(e) => setNewMaintenance({ ...newMaintenance, description: e.target.value })} placeholder="Maintenance details..." sx={{ mt: 0.5 }} /></div>
          </Box>
          <DialogFooter><Button variant="outline" onClick={() => setIsMaintenanceDialogOpen(false)}>Cancel</Button><Button onClick={handleSchedule} disabled={scheduleMutation.isPending || !newMaintenance.equipmentId || !newMaintenance.scheduledDate}>{scheduleMutation.isPending ? "Scheduling..." : "Schedule"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
