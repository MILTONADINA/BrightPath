import { useState } from "react";
import {
  useTransportRoute,
  useCreateRouteStop,
  useDeleteRouteStop,
} from "@/hooks/useTransport";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import Box from "@mui/material/Box";
import Plus from "@mui/icons-material/Add";
import Trash2 from "@mui/icons-material/Delete";
import { formatWallClockTime } from "@/lib/format-wall-clock-time";
import { ErrorState } from "@/components/shared/ErrorState";

// Route Stops Dialog Component
export function RouteStopsDialog({
  routeId,
  onClose,
}: {
  routeId: string;
  onClose: () => void;
}) {
  const { data: route, error, refetch } = useTransportRoute(routeId);
  const stops = route?.stops || [];
  const createStop = useCreateRouteStop();
  const deleteStop = useDeleteRouteStop();
  const [newStop, setNewStop] = useState({
    name: "",
    pickup_time: "",
    dropoff_time: "",
  });

  // INV-TRUTH-001: a failed route/stops read must not become "No stops" or an
  // add-stop form based on an unknown route.
  if (error) return <ErrorState error={error} retry={() => void refetch()} />;

  const handleAddStop = () => {
    if (!newStop.name) return;
    createStop.mutate(
      {
        route_id: routeId,
        stop_name: newStop.name,
        pickup_time: newStop.pickup_time || undefined,
        dropoff_time: newStop.dropoff_time || undefined,
        stop_order: (stops?.length || 0) + 1,
      },
      {
        onSuccess: () => {
          setNewStop({ name: "", pickup_time: "", dropoff_time: "" });
        },
      }
    );
  };

  return (
    <Dialog open={true} onOpenChange={() => onClose()}>
      <DialogContent sx={{ maxWidth: { sm: 'lg' } }}>
        <DialogHeader>
          <DialogTitle>Route Stops</DialogTitle>
          <DialogDescription>
            Manage pickup and dropoff stops for this route
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Input
              placeholder="Stop name"
              value={newStop.name}
              onChange={(e) => setNewStop({ ...newStop, name: e.target.value })}
            />
            <Input
              type="time"
              placeholder="Pickup"
              value={newStop.pickup_time}
              onChange={(e) =>
                setNewStop({ ...newStop, pickup_time: e.target.value })
              }
              sx={{ width: 112 }}
            />
            <Button onClick={handleAddStop} disabled={createStop.isPending} aria-label="Add stop">
              <Plus sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>

          <Box sx={{ maxHeight: '16rem', display: 'flex', flexDirection: 'column', gap: 1, overflow: 'auto' }}>
            {stops?.map((stop, index) => (
              <Box
                key={stop.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Badge variant="outline">{index + 1}</Badge>
                  <div>
                    <Box sx={{ fontWeight: 500 }}>{stop.stop_name}</Box>
                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      Pickup: {formatWallClockTime(stop.pickup_time)}
                      {" · "}
                      Drop-off: {formatWallClockTime(stop.dropoff_time)}
                    </Box>
                  </div>
                </Box>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Delete ${stop.stop_name}`}
                  onClick={() => deleteStop.mutate(stop.id)}
                  disabled={deleteStop.isPending}
                >
                  <Trash2 sx={{ height: 16, width: 16 }} />
                </Button>
              </Box>
            ))}
            {stops?.length === 0 && (
              <Box sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                No stops added yet
              </Box>
            )}
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
