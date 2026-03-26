import Box from "@mui/material/Box";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface CreateBehaviorRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateBehaviorRecordDialog({
  open,
  onOpenChange,
}: CreateBehaviorRecordDialogProps) {
  const behaviorCategories = [
    "Academic Excellence",
    "Leadership",
    "Discipline",
    "Attendance",
    "Participation",
    "Teamwork",
    "Respect",
    "Responsibility",
    "Other",
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Record Student Behavior</DialogTitle>
          <DialogDescription>
            Document positive or negative student behavior incidents
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="student">Student</Label>
              <Select>
                <SelectTrigger id="student">
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">John Kamau - 2024/001</SelectItem>
                  <SelectItem value="2">Sarah Wanjiku - 2024/002</SelectItem>
                  <SelectItem value="3">David Otieno - 2024/003</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="type">Behavior Type</Label>
              <Select>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="positive">Positive</SelectItem>
                  <SelectItem value="negative">Negative</SelectItem>
                  <SelectItem value="neutral">Neutral</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="category">Category</Label>
              <Select>
                <SelectTrigger id="category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {behaviorCategories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="points">Points</Label>
              <Input
                id="points"
                type="number"
                placeholder="e.g., 10 or -5"
                defaultValue={0}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe the behavior incident in detail..."
              rows={4}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="action">Action Taken (Optional)</Label>
            <Textarea
              id="action"
              placeholder="Describe any action taken or consequences..."
              rows={3}
            />
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'action.hover', p: 2, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Behavior Point Guidelines:</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <li>• Positive behaviors: +5 to +20 points</li>
              <li>• Minor infractions: -5 to -10 points</li>
              <li>• Major infractions: -15 to -30 points</li>
              <li>• Exceptional achievements: +25 to +50 points</li>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Record Behavior</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
