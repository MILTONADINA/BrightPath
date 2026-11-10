/**
 * Schedule Trip dialog for Transport Officer Dashboard
 */
import { Button } from "@/components/ui/button";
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
import type { Vehicle, TransportRoute } from "@/hooks/useTransport";
import { SCHEDULABLE_VEHICLE_STATUSES } from "./vehicle-statuses";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface NewTripData {
  vehicle_id: string;
  route_id: string;
  trip_date: string;
  purpose: string;
  status: "scheduled";
}

interface ScheduleTripDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newTrip: NewTripData;
  setNewTrip: (trip: NewTripData) => void;
  vehicles: Vehicle[] | undefined;
  routes: TransportRoute[] | undefined;
  onSchedule: () => void;
  isPending: boolean;
}

export function ScheduleTripDialog({
  open,
  onOpenChange,
  newTrip,
  setNewTrip,
  vehicles,
  routes,
  onSchedule,
  isPending,
}: ScheduleTripDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Schedule Trip</DialogTitle>
          <DialogDescription>Plan a new transport trip</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vehicle</Box>
            <Select
              value={newTrip.vehicle_id}
              onValueChange={(value) => setNewTrip({ ...newTrip, vehicle_id: value })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
                <SelectValue placeholder="Select vehicle" />
              </SelectTrigger>
              <SelectContent>
                {vehicles?.filter((v: Vehicle) => SCHEDULABLE_VEHICLE_STATUSES.has(v.status)).map((v: Vehicle) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.registration_number} ({v.type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Route</Box>
            <Select
              value={newTrip.route_id}
              onValueChange={(value) => setNewTrip({ ...newTrip, route_id: value })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
                <SelectValue placeholder="Select route" />
              </SelectTrigger>
              <SelectContent>
                {routes?.filter((r: TransportRoute) => r.is_active).map((r: TransportRoute) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.route_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Date</Box>
            <Input
              type="date"
              value={newTrip.trip_date}
              onChange={(e) => setNewTrip({ ...newTrip, trip_date: e.target.value })}
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Purpose</Box>
            <Textarea
              value={newTrip.purpose}
              onChange={(e) => setNewTrip({ ...newTrip, purpose: e.target.value })}
              placeholder="Trip purpose..."
              sx={{ mt: 0.5 }}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onSchedule}
            disabled={isPending || !newTrip.vehicle_id || !newTrip.trip_date}
          >
            {isPending ? "Scheduling..." : "Schedule Trip"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
