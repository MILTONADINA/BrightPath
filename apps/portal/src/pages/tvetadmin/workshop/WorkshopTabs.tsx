/**
 * Workshop Dashboard - Maintenance, Usage, Safety Tabs & Maintenance Dialog
 */

import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import type { Equipment } from "@/hooks/useTvet";
import Box from "@mui/material/Box";

/** Equipment row as surfaced by the maintenance-due view (adds its schedule dates). */
type MaintenanceDueEquipment = Equipment & {
  next_maintenance_date?: string | null;
  last_maintenance_date?: string | null;
};

interface MaintenanceTabProps {
  maintenanceDue: MaintenanceDueEquipment[] | undefined;
  onLogMaintenance: (item: Equipment) => void;
}

export function MaintenanceTab({ maintenanceDue, onLogMaintenance }: MaintenanceTabProps) {
  return (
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
            {maintenanceDue.map((item) => (
              <Box
                key={item.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <div>
                  <Box component="p" sx={{ fontWeight: 500 }}>{item.name}</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Due: {item.next_maintenance_date} &bull; Last: {item.last_maintenance_date || "Never"}
                  </Box>
                </div>
                <Button
                  size="sm"
                  onClick={() => onLogMaintenance(item)}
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
  );
}

export function UsageTab() {
  return (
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
  );
}

export function SafetyTab() {
  return (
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
          ].map((item) => (
            <Box key={item} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', flexShrink: 0 }} />
              <Box component="span">{item}</Box>
            </Box>
          ))}
          <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
            <Box component="p" sx={{ fontSize: '0.875rem' }}>
              Verify each item during your daily workshop inspection. Digital sign-off tracking is coming soon.
            </Box>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

interface MaintenanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  equipmentName: string;
  notes: string;
  onNotesChange: (notes: string) => void;
  onConfirm: () => void;
  isPending: boolean;
}

export function MaintenanceDialog({ open, onOpenChange, equipmentName, notes, onNotesChange, onConfirm, isPending }: MaintenanceDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log Maintenance</DialogTitle>
          <DialogDescription>
            Record maintenance for {equipmentName}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Box component="label" htmlFor="maintenance-notes" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Maintenance Notes</Box>
            <Box sx={{ mt: 0.5 }}>
              <Textarea
                id="maintenance-notes"
                value={notes}
                onChange={(e) => onNotesChange(e.target.value)}
                placeholder="Describe the maintenance performed..."
              />
            </Box>
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Saving..." : "Log Maintenance"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
