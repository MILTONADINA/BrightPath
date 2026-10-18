import React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { backendApi } from "@/lib/backend-api";
import { useSubjects } from "@/hooks/useSubjectCatalog";
import { ErrorState } from '@/components/shared/ErrorState';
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
  // Real subject UUIDs — the DB column subject_combinations.subjects is uuid[],
  // so free-text names cannot persist. The multi-select feeds ids from here.
  subjectIds: string[];
}

const EMPTY_FORM: CombinationFormState = {
  name: "",
  code: "",
  stream: "",
  subjectIds: [],
};

export function SubjectCombinationDialog({
  open,
  onOpenChange,
  streamTypes,
}: SubjectCombinationDialogProps) {
  const queryClient = useQueryClient();
  const subjectsQuery = useSubjects();
  const { data: subjects = [] } = subjectsQuery;
  const [form, setForm] = React.useState<CombinationFormState>(EMPTY_FORM);

  const updateField = (field: "name" | "code" | "stream", value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const toggleSubject = (id: string) =>
    setForm((prev) => ({
      ...prev,
      subjectIds: prev.subjectIds.includes(id)
        ? prev.subjectIds.filter((s) => s !== id)
        : [...prev.subjectIds, id],
    }));

  const createMutation = useMutation({
    mutationFn: async (input: CombinationFormState) => {
      const { data } = await backendApi.post(
        "/institution/secondary/subject-combinations",
        {
          combination_name: input.name.trim(),
          combination_code: input.code.trim(),
          stream: input.stream || undefined,
          subjects: input.subjectIds,
        },
      );
      return data;
    },
    onSuccess: () => {
      toast.success("Subject combination created");
      setForm(EMPTY_FORM);
      onOpenChange(false);
      return queryClient.invalidateQueries({ queryKey: ["subject-combinations"] });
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
    if (form.subjectIds.length === 0) {
      toast.error("Select at least one subject");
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
            <Label>Elective Subjects</Label>
            <Box
              sx={{
                mt: 1,
                maxHeight: 200,
                overflowY: 'auto',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                p: 1,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {subjectsQuery.error ? (
                <ErrorState
                  error={subjectsQuery.error}
                  title="Subject catalog unavailable"
                  retry={() => void subjectsQuery.refetch()}
                />
              ) : subjectsQuery.isLoading ? (
                <Box role="status" sx={{ p: 1 }}>Loading subjects…</Box>
              ) : subjects.length === 0 ? (
                <Box sx={{ p: 1, color: 'text.secondary', fontSize: 14 }}>
                  No subjects available — add subjects to the catalog first.
                </Box>
              ) : (
                subjects.map((subject) => (
                  <Checkbox
                    key={subject.id}
                    checked={form.subjectIds.includes(subject.id)}
                    onCheckedChange={() => toggleSubject(subject.id)}
                    label={subject.name}
                  />
                ))
              )}
            </Box>
          </div>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={createMutation.isPending || subjectsQuery.isLoading || !!subjectsQuery.error}
          >
            {createMutation.isPending ? 'Creating...' : 'Create Combination'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
