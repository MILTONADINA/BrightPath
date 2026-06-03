import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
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

interface StreamType {
  value: string;
  label: string;
  color?: string;
}

interface SubjectCombinationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  streamTypes: StreamType[];
}

export function SubjectCombinationDialog({
  open,
  onOpenChange,
  streamTypes,
}: SubjectCombinationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'lg' }}>
        <DialogHeader>
          <DialogTitle>Create Subject Combination</DialogTitle>
          <DialogDescription>
            Define a new subject combination for KCSE
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label>Combination Name</Label>
            <Input placeholder="e.g., Pure Sciences" />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Code</Label>
              <Input placeholder="e.g., SCI-1" />
            </div>
            <div>
              <Label>Stream Type</Label>
              <Select>
                <SelectTrigger>
                  <SelectValue placeholder="Select stream" />
                </SelectTrigger>
                <SelectContent>
                  {streamTypes.filter(s => s.value !== 'all').map(stream => (
                    <SelectItem key={stream.value} value={stream.value}>
                      {stream.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Box>
          <div>
            <Label>Elective Subjects (comma separated)</Label>
            <Input placeholder="Physics, Chemistry, Biology" />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Create Combination</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
