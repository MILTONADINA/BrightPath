import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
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

const DEFAULT_CATEGORY_OPTIONS = [
  { value: "sports", label: "Sports" },
  { value: "arts", label: "Arts & Music" },
  { value: "academic", label: "Academic" },
  { value: "service", label: "Community Service" },
  { value: "technology", label: "Technology" },
];

interface ActivityFormData {
  name: string;
  description: string;
  category: string;
  schedule: string;
  location: string;
  max_participants: number;
}

const EMPTY_FORM: ActivityFormData = {
  name: "",
  description: "",
  category: "",
  schedule: "",
  location: "",
  max_participants: 30,
};

interface CreateActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ActivityFormData;
  onFormDataChange: (activity: ActivityFormData) => void;
  onSubmit: () => void;
  isPending: boolean;
  categoryOptions?: { value: string; label: string }[];
}

export function CreateActivityDialog({
  open,
  onOpenChange,
  formData,
  onFormDataChange,
  onSubmit,
  isPending,
  categoryOptions = DEFAULT_CATEGORY_OPTIONS,
}: CreateActivityDialogProps) {
  const data = formData ?? EMPTY_FORM;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Activity</DialogTitle>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Activity Name</Label>
            <Input
              id="name"
              value={data.name}
              onChange={(e) =>
                onFormDataChange({ ...data, name: e.target.value })
              }
              placeholder="e.g., Basketball Club"
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="category">Category</Label>
            <Select
              value={data.category}
              onValueChange={(value) =>
                onFormDataChange({ ...data, category: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categoryOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={data.description}
              onChange={(e) =>
                onFormDataChange({ ...data, description: e.target.value })
              }
              placeholder="Describe the activity..."
            />
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="schedule">Schedule</Label>
              <Input
                id="schedule"
                value={data.schedule}
                onChange={(e) =>
                  onFormDataChange({ ...data, schedule: e.target.value })
                }
                placeholder="e.g., Mon & Wed 3-5pm"
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                value={data.location}
                onChange={(e) =>
                  onFormDataChange({ ...data, location: e.target.value })
                }
                placeholder="e.g., Sports Hall"
              />
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="max">Max Participants</Label>
            <Input
              id="max"
              type="number"
              value={data.max_participants}
              onChange={(e) =>
                onFormDataChange({
                  ...data,
                  max_participants: parseInt(e.target.value) || 30,
                })
              }
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={!data.name || isPending}>
            {isPending ? "Creating..." : "Create Activity"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
