import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { backendApi } from "@/lib/backend-api";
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

interface CombinationFormState {
  name: string;
  code: string;
  stream: string;
  electives: string;
}

const EMPTY_FORM: CombinationFormState = {
  name: "",
  code: "",
  stream: "",
  electives: "",
};

export function SubjectCombinationDialog({
  open,
  onOpenChange,
  streamTypes,
}: SubjectCombinationDialogProps) {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState<CombinationFormState>(EMPTY_FORM);

  const updateField = (field: keyof CombinationFormState, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const createMutation = useMutation({
    mutationFn: async (input: CombinationFormState) => {
      const subjects = input.electives
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const { data } = await backendApi.post(
        "/institution/secondary/subject-combinations",
        {
          combination_name: input.name.trim(),
          combination_code: input.code.trim(),
          stream: input.stream || undefined,
          subjects,
        },
      );
      return data;
    },
    onSuccess: () => {
      toast.success("Subject combination created");
      queryClient.invalidateQueries({ queryKey: ["subject-combinations"] });
      setForm(EMPTY_FORM);
      onOpenChange(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to create combination: ${error.message}`);
    },
  });

  const handleSubmit = () => {
    if (!form.name.trim() || !form.code.trim()) {
      toast.error("Combination name and code are required");
      return;
    }
    createMutation.mutate(form);
  };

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
            <Input
              placeholder="e.g., Pure Sciences"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
            />
          </div>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label>Code</Label>
              <Input
                placeholder="e.g., SCI-1"
                value={form.code}
                onChange={(e) => updateField('code', e.target.value)}
              />
            </div>
            <div>
              <Label>Stream Type</Label>
              <Select value={form.stream} onValueChange={(v) => updateField('stream', v)}>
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
            <Input
              placeholder="Physics, Chemistry, Biology"
              value={form.electives}
              onChange={(e) => updateField('electives', e.target.value)}
            />
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create Combination'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
