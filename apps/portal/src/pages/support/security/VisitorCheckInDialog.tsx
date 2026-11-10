import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import type { CheckInVisitorInput } from "@/hooks/useSecurity";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface VisitorCheckInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newVisitor: CheckInVisitorInput;
  setNewVisitor: (visitor: CheckInVisitorInput) => void;
  onCheckIn: () => void;
  isPending: boolean;
}

export function VisitorCheckInDialog({
  open,
  onOpenChange,
  newVisitor,
  setNewVisitor,
  onCheckIn,
  isPending,
}: VisitorCheckInDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Visitor Check-In</DialogTitle>
          <DialogDescription>Register a new visitor</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Visitor Name</Box>
            <Input
              value={newVisitor.visitor_name}
              onChange={(e) => setNewVisitor({ ...newVisitor, visitor_name: e.target.value })}
              placeholder="Full name"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Phone Number</Box>
            <Input
              value={newVisitor.visitor_phone}
              onChange={(e) => setNewVisitor({ ...newVisitor, visitor_phone: e.target.value })}
              placeholder="Contact number"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Purpose of Visit</Box>
            <Select
              value={newVisitor.purpose}
              onValueChange={(value) => setNewVisitor({ ...newVisitor, purpose: value })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
                <SelectValue placeholder="Select purpose" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="meeting">Meeting</SelectItem>
                <SelectItem value="delivery">Delivery</SelectItem>
                <SelectItem value="parent">Parent/Guardian</SelectItem>
                <SelectItem value="contractor">Contractor</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Visiting</Box>
            <Input
              value={newVisitor.visiting}
              onChange={(e) => setNewVisitor({ ...newVisitor, visiting: e.target.value })}
              placeholder="Person/Department to visit"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <Box component="label" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vehicle Registration (Optional)</Box>
            <Input
              value={newVisitor.vehicle_registration}
              onChange={(e) => setNewVisitor({ ...newVisitor, vehicle_registration: e.target.value })}
              placeholder="License plate"
              sx={{ mt: 0.5 }}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={onCheckIn}
            disabled={isPending || !newVisitor.visitor_name || !newVisitor.purpose}
          >
            {isPending ? "Checking In..." : "Check In"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
