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
import type { CreateITTicketInput } from "@/hooks/useITSupport";
import Box from "@mui/material/Box";

interface TicketDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  newTicket: CreateITTicketInput;
  setNewTicket: (ticket: CreateITTicketInput) => void;
  onCreate: () => void;
  isPending: boolean;
}

export function TicketDialog({
  open,
  onOpenChange,
  newTicket,
  setNewTicket,
  onCreate,
  isPending,
}: TicketDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Support Ticket</DialogTitle>
          <DialogDescription>Submit a new IT support request</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Title</label>
            <Input
              value={newTicket.title}
              onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
              placeholder="Brief description of the issue"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Category</label>
            <Select
              value={newTicket.category}
              onValueChange={(value) => setNewTicket({ ...newTicket, category: value })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hardware">Hardware</SelectItem>
                <SelectItem value="software">Software</SelectItem>
                <SelectItem value="network">Network</SelectItem>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="security">Security</SelectItem>
                <SelectItem value="account">Account/Access</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Priority</label>
            <Select
              value={newTicket.priority}
              onValueChange={(value) => setNewTicket({ ...newTicket, priority: value as CreateITTicketInput['priority'] })}
            >
              <SelectTrigger sx={{ mt: 0.5 }}>
                <SelectValue placeholder="Select priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Reported By</label>
            <Input
              value={newTicket.requested_by}
              onChange={(e) => setNewTicket({ ...newTicket, requested_by: e.target.value })}
              placeholder="Name or email of requester"
              sx={{ mt: 0.5 }}
            />
          </div>
          <div>
            <label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Description</label>
            <Textarea
              value={newTicket.description}
              onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
              placeholder="Detailed description of the issue..."
              sx={{ mt: 0.5 }}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={onCreate}
            disabled={isPending || !newTicket.title || !newTicket.category}
          >
            {isPending ? "Creating..." : "Submit Ticket"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
