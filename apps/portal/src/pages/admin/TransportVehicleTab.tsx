import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import Box from "@mui/material/Box";
import type { RouteFormData } from "./hooks/useTransportManagement";

interface RouteFormDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingRouteId: string | null;
  routeForm: RouteFormData;
  setRouteForm: (form: RouteFormData) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isSubmitting: boolean;
  currency?: string;
}

export function RouteFormDialog({
  isOpen,
  onOpenChange,
  editingRouteId,
  routeForm,
  setRouteForm,
  onSubmit,
  onCancel,
  isSubmitting,
  currency,
}: RouteFormDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
        <DialogHeader>
          <DialogTitle>
            {editingRouteId ? "Edit Route" : "Create New Route"}
          </DialogTitle>
          <DialogDescription>
            {editingRouteId
              ? "Update route details"
              : "Add a new transport route for students"}
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="name">Route Name *</Label>
            <Input
              id="name"
              placeholder="e.g., Route A - North"
              value={routeForm.route_name}
              onChange={(e) =>
                setRouteForm({ ...routeForm, route_name: e.target.value })
              }
            />
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              placeholder="Brief description of the route"
              value={routeForm.description}
              onChange={(e) =>
                setRouteForm({ ...routeForm, description: e.target.value })
              }
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="vehicle">Vehicle Number</Label>
              <Input
                id="vehicle"
                placeholder="KAA 123B"
                value={routeForm.vehicle_registration}
                onChange={(e) =>
                  setRouteForm({
                    ...routeForm,
                    vehicle_registration: e.target.value,
                  })
                }
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="capacity">Capacity</Label>
              <Input
                id="capacity"
                type="number"
                value={routeForm.capacity}
                onChange={(e) =>
                  setRouteForm({
                    ...routeForm,
                    capacity: parseInt(e.target.value) || 40,
                  })
                }
              />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="driver">Driver Name</Label>
              <Input
                id="driver"
                placeholder="John Doe"
                value={routeForm.driver_name}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, driver_name: e.target.value })
                }
              />
            </Box>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="phone">Driver Phone</Label>
              <Input
                id="phone"
                placeholder="+254..."
                value={routeForm.driver_phone}
                onChange={(e) =>
                  setRouteForm({ ...routeForm, driver_phone: e.target.value })
                }
              />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gap: 1 }}>
            <Label htmlFor="fee">Monthly Fee ({currency ?? "currency unavailable"})</Label>
            {/* INV-MONEY-002: keep the typed TEXT. `parseInt(...) || 0` both
                truncated every cent an admin entered and sent a JSON number,
                which CreateRouteDto/@IsExactMoney now rejects with a 400. */}
            <Input
              id="fee"
              type="number"
              min={0}
              step="0.01"
              value={routeForm.monthly_fee}
              onChange={(e) =>
                setRouteForm({
                  ...routeForm,
                  monthly_fee: e.target.value,
                })
              }
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            onClick={onSubmit}
            disabled={isSubmitting || !routeForm.route_name}
          >
            {isSubmitting && (
              <CircularProgress size={16} sx={{ mr: 1 }} />
            )}
            {editingRouteId ? "Update Route" : "Create Route"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteRouteDialogProps {
  open: boolean;
  onOpenChange: () => void;
  onConfirm: () => void;
  isPending: boolean;
}

export function DeleteRouteDialog({
  open,
  onOpenChange,
  onConfirm,
  isPending,
}: DeleteRouteDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Route</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this route? All assigned students
            will be unassigned. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
          >
            {isPending ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
