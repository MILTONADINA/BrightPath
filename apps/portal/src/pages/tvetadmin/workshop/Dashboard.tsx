import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import BuildIcon from "@mui/icons-material/Build";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import InventoryIcon from "@mui/icons-material/Inventory";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";

import { useAuth } from "@/contexts/AuthContext";
import { useTVETWorkshopStats, useTVETEquipment, useLogEquipmentMaintenance, type Equipment } from "@/hooks/useTvet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";

import { EquipmentTab } from "./EquipmentTab";
import { UsageTab, SafetyTab, MaintenanceDialog } from "./WorkshopTabs";

export default function WorkshopSupervisorDashboard() {
  // `tenantId` is not a member of AuthContext — the destructure yielded
  // `undefined`, every `enabled: !!tenantId` query stayed disabled, and the
  // tiles rendered 0 with no spinner and no error. The context exposes
  // getCurrentTenantId().
  const { getCurrentTenantId } = useAuth();
  const tenantId = getCurrentTenantId() ?? undefined;
  const [activeTab, setActiveTab] = useState("equipment");
  const [searchTerm, setSearchTerm] = useState("");
  const [isMaintenanceDialogOpen, setIsMaintenanceDialogOpen] = useState(false);
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [maintenanceNotes, setMaintenanceNotes] = useState("");

  const { data: stats, isLoading, error: statsError, refetch: refetchStats } = useTVETWorkshopStats(tenantId);
  const { data: equipment, isLoading: equipmentLoading, error: equipmentError, refetch: refetchEquipment } = useTVETEquipment(tenantId);

  const logMaintenanceMutation = useLogEquipmentMaintenance();

  const readError = statsError || equipmentError;
  // INV-TRUTH-001: failed workshop reads are not zero equipment KPIs or a
  // genuinely empty inventory.
  if (readError) return <ErrorState error={readError} title="Failed to load workshop dashboard"
    retry={() => void Promise.all([refetchStats(), refetchEquipment()])} />;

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

  const statCards = [
    { label: "Total Equipment", value: stats?.total || 0, icon: InventoryIcon, color: "info.main" },
    { label: "Available", value: stats?.available || 0, icon: CheckCircleIcon, color: "success.main" },
    { label: "In Use", value: stats?.inUse || 0, icon: BuildIcon, color: "secondary.main" },
    { label: "Needs Attention", value: (stats?.maintenance || 0) + (stats?.needsRepair || 0), icon: WarningIcon, color: "warning.main" },
  ];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, letterSpacing: '-0.015em' }}>Workshop Supervisor Dashboard</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>Equipment inventory, maintenance, and workshop safety</Box>
        </div>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="outline" onClick={() => setActiveTab("safety")}><SecurityIcon sx={{ mr: 1, height: 16, width: 16 }} />Safety Checklist</Button>
          <Button disabled title="Equipment registration coming soon" aria-label="Add Equipment (coming soon)"><AddIcon sx={{ mr: 1, height: 16, width: 16 }} />Add Equipment</Button>
        </Box>
      </Box>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
              <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>{stat.label}</CardTitle>
              <stat.icon sx={{ fontSize: 16, color: stat.color }} />
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{isLoading ? "..." : stat.value}</Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="equipment">Equipment Inventory</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance Schedule</TabsTrigger>
          <TabsTrigger value="usage">Usage Log</TabsTrigger>
          <TabsTrigger value="safety">Safety</TabsTrigger>
        </TabsList>
        <TabsContent value="equipment" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <EquipmentTab
            equipment={equipment}
            equipmentLoading={equipmentLoading}
            searchTerm={searchTerm}
            onSearchTermChange={setSearchTerm}
            onLogMaintenance={(item) => { setSelectedEquipment(item); setIsMaintenanceDialogOpen(true); }}
          />
        </TabsContent>
        <TabsContent value="maintenance">
          {/* No maintenance-schedule / next-due data exists on the backend
              (tvet_equipment has no due-date column and the maintenance table
              is a past-event log), so show an honest placeholder instead of a
              false "all up to date" assertion. Completed maintenance is logged
              per-equipment from the Equipment Inventory tab. */}
          <Card>
            <CardHeader>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <BuildIcon sx={{ height: 20, width: 20 }} />
                Maintenance Schedule
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                <BuildIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 1, opacity: 0.5 }} />
                <p>Maintenance scheduling is coming soon</p>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  Record completed maintenance from the Equipment Inventory tab.
                </Box>
              </Box>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="usage"><UsageTab /></TabsContent>
        <TabsContent value="safety"><SafetyTab /></TabsContent>
      </Tabs>

      <MaintenanceDialog
        open={isMaintenanceDialogOpen}
        onOpenChange={setIsMaintenanceDialogOpen}
        equipmentName={selectedEquipment?.name || ""}
        notes={maintenanceNotes}
        onNotesChange={setMaintenanceNotes}
        onConfirm={() => { if (selectedEquipment) handleLogMaintenance(selectedEquipment.id, maintenanceNotes); }}
        isPending={logMaintenanceMutation.isPending}
      />
    </Box>
  );
}
