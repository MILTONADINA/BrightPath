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
import type { CreateMaintenanceRequestInput } from "@/hooks/useMaintenance";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface WorkOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newWorkOrder: CreateMaintenanceRequestInput;
  setNewWorkOrder: (order: CreateMaintenanceRequestInput) => void;
  onCreate: () => void;
  isPending: boolean;
}

export function WorkOrderDialog({
  open,
  onOpenChange,
  newWorkOrder,
  setNewWorkOrder,
  onCreate,
  isPending,
}: WorkOrderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Work Order</DialogTitle>
          <DialogDescription>Submit a new maintenance request</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Title</Box>
            <Input
              value={newWorkOrder.title}
              onChange={(e) => setNewWorkOrder({ ...newWorkOrder, title: e.target.value })}
              placeholder="Brief description of the issue"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Category</Box>
            <Select
              value={newWorkOrder.category}
              onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, category: value })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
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
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Priority</Box>
            <Select
              value={newWorkOrder.priority}
              onValueChange={(value) => setNewWorkOrder({ ...newWorkOrder, priority: value as CreateMaintenanceRequestInput['priority'] })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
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
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Location</Box>
            <Input
              value={newWorkOrder.location}
              onChange={(e) => setNewWorkOrder({ ...newWorkOrder, location: e.target.value })}
              placeholder="Building/Room number"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</Box>
            <Textarea
              value={newWorkOrder.description}
              onChange={(e) => setNewWorkOrder({ ...newWorkOrder, description: e.target.value })}
              placeholder="Detailed description of the issue..."
              sx={{ mt: 0.5 }}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={onCreate}
            disabled={isPending || !newWorkOrder.title || !newWorkOrder.category}
          >
            {isPending ? "Creating..." : "Create Work Order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
