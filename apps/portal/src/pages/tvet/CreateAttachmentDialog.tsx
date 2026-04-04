import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AttachmentFormData {
  student_id: string;
  company_name: string;
  company_address: string;
  supervisor_name: string;
  supervisor_phone: string;
  supervisor_email: string;
  start_date: string;
  end_date: string;
}

interface CreateAttachmentDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  formData: AttachmentFormData;
  setFormData: (data: AttachmentFormData) => void;
  onCreate: () => void;
  isPending: boolean;
}

export function CreateAttachmentDialog({
  isOpen,
  onOpenChange,
  formData,
  setFormData,
  onCreate,
  isPending,
}: CreateAttachmentDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '600px' } }}>
        <DialogHeader>
          <DialogTitle>New Industry Attachment</DialogTitle>
          <DialogDescription>
            Register a student for industry placement
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="student">Student ID *</Label>
            <Input
              id="student"
              placeholder="Enter student ID"
              value={formData.student_id}
              onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="company">Company Name *</Label>
            <Input
              id="company"
              placeholder="e.g., Tech Solutions Ltd"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="address">Company Address</Label>
            <Textarea
              id="address"
              placeholder="Company physical address..."
              value={formData.company_address}
              onChange={(e) => setFormData({ ...formData, company_address: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="supervisor">Supervisor Name</Label>
              <Input
                id="supervisor"
                placeholder="Full name"
                value={formData.supervisor_name}
                onChange={(e) => setFormData({ ...formData, supervisor_name: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                placeholder="+254..."
                value={formData.supervisor_phone}
                onChange={(e) => setFormData({ ...formData, supervisor_phone: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="supervisor@company.com"
                value={formData.supervisor_email}
                onChange={(e) => setFormData({ ...formData, supervisor_email: e.target.value })}
              />
            </Box>
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="start">Start Date *</Label>
              <Input
                id="start"
                type="date"
                value={formData.start_date}
                onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="end">End Date *</Label>
              <Input
                id="end"
                type="date"
                value={formData.end_date}
                onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
              />
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onCreate} disabled={isPending}>
            {isPending ? "Creating..." : "Create Attachment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
