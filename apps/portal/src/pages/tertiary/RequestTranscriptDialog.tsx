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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TranscriptFormData {
  transcript_type: "official" | "unofficial" | "sealed";
  purpose: string;
  recipient_name: string;
  recipient_address: string;
  delivery_method: "email" | "mail" | "pickup";
  copies_requested: number;
}

interface RequestTranscriptDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  formData: TranscriptFormData;
  setFormData: (data: TranscriptFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function RequestTranscriptDialog({
  isOpen,
  onOpenChange,
  formData,
  setFormData,
  onSubmit,
  isPending,
}: RequestTranscriptDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Request Transcript</DialogTitle>
          <DialogDescription>
            Submit a new transcript request
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Transcript Type</Label>
              <Select
                value={formData.transcript_type}
                onValueChange={(value) => {
                  if (value === "official" || value === "unofficial" || value === "sealed") {
                    setFormData({ ...formData, transcript_type: value });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="official">Official</SelectItem>
                  <SelectItem value="unofficial">Unofficial</SelectItem>
                  <SelectItem value="sealed">Sealed</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Number of Copies</Label>
              <Input
                type="number"
                min={1}
                max={10}
                value={formData.copies_requested}
                onChange={(e) =>
                  setFormData({ ...formData, copies_requested: parseInt(e.target.value) || 1 })
                }
              />
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Purpose *</Label>
            <Input
              placeholder="e.g., Graduate school application"
              value={formData.purpose}
              onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Delivery Method</Label>
            <Select
              value={formData.delivery_method}
              onValueChange={(value) => {
                if (value === "email" || value === "mail" || value === "pickup") {
                  setFormData({ ...formData, delivery_method: value });
                }
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="mail">Postal Mail</SelectItem>
                <SelectItem value="pickup">Pickup</SelectItem>
              </SelectContent>
            </Select>
          </Box>
          {formData.delivery_method === "mail" && (
            <>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Recipient Name</Label>
                <Input
                  placeholder="Name of recipient/institution"
                  value={formData.recipient_name}
                  onChange={(e) => setFormData({ ...formData, recipient_name: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Mailing Address</Label>
                <Textarea
                  placeholder="Full postal address"
                  value={formData.recipient_address}
                  onChange={(e) => setFormData({ ...formData, recipient_address: e.target.value })}
                />
              </Box>
            </>
          )}
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? "Submitting..." : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
