import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { useToast } from "@/hooks/useToast";
import { useStudents } from "@/hooks/useStudents";
import { createBehaviorIncident, type BehaviorIncident } from "@/lib/api/behavior";
import { tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";

interface CreateBehaviorRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const INCIDENT_TYPES: BehaviorIncident["incident_type"][] = [
  "misconduct", "fighting", "bullying", "disrespect", "truancy",
  "academic_dishonesty", "substance_abuse", "vandalism", "theft", "other",
];

const SEVERITIES: BehaviorIncident["severity"][] = ["minor", "moderate", "major", "severe"];

const emptyForm = (incidentDate = "") => ({
  student_id: "",
  incident_type: "" as BehaviorIncident["incident_type"] | "",
  severity: "" as BehaviorIncident["severity"] | "",
  incident_date: incidentDate,
  location: "",
  description: "",
  witnesses: "",
});

export function CreateBehaviorRecordDialog({
  open,
  onOpenChange,
}: CreateBehaviorRecordDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: studentsData } = useStudents();
  const students = Array.isArray(studentsData) ? studentsData : [];
  const { locale, isLoading: configLoading } = useTenantConfig();

  const [form, setForm] = useState(() => emptyForm());
  useEffect(() => {
    if (!open || configLoading) return;
    // INV-TIME-001: incident_date is behavior_incidents DATE; derive its
    // default from the tenant calendar (and refresh it each dialog opening),
    // never from UTC or the viewer device day.
    setForm(emptyForm(tenantToday(locale.timezone)));
  }, [configLoading, locale.timezone, open]);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const mutation = useMutation({
    mutationFn: () =>
      createBehaviorIncident({
        student_id: form.student_id,
        incident_type: form.incident_type as BehaviorIncident["incident_type"],
        severity: form.severity as BehaviorIncident["severity"],
        incident_date: form.incident_date,
        location: form.location || undefined,
        description: form.description,
        witnesses: form.witnesses || undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["behavior-incidents"] });
      toast({ title: "Recorded", description: "Behavior incident saved." });
      setForm(emptyForm(tenantToday(locale.timezone)));
      onOpenChange(false);
    },
    onError: (err) => {
      toast({
        title: "Error",
        description: (err as Error)?.message || "Could not save the behavior incident.",
        variant: "destructive",
      });
    },
  });

  const canSubmit =
    !!form.student_id && !!form.incident_type && !!form.severity && form.description.trim().length > 0;

  const handleSubmit = () => {
    if (!canSubmit) {
      toast({
        title: "Missing information",
        description: "Select a student, incident type, severity, and add a description.",
        variant: "destructive",
      });
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Record Student Behavior</DialogTitle>
          <DialogDescription>
            Document a student behavior or disciplinary incident
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="student">Student</Label>
              <Select value={form.student_id} onValueChange={(v) => set("student_id", v)}>
                <SelectTrigger id="student">
                  <SelectValue placeholder="Select student" />
                </SelectTrigger>
                <SelectContent>
                  {students.length === 0 ? (
                    <SelectItem value="__none" disabled>No students found</SelectItem>
                  ) : (
                    students.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.first_name} {s.last_name}
                        {s.admission_number ? ` - ${s.admission_number}` : ""}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="type">Incident Type</Label>
              <Select value={form.incident_type} onValueChange={(v) => set("incident_type", v as BehaviorIncident["incident_type"])}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {INCIDENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="severity">Severity</Label>
              <Select value={form.severity} onValueChange={(v) => set("severity", v as BehaviorIncident["severity"])}>
                <SelectTrigger id="severity">
                  <SelectValue placeholder="Select severity" />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITIES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="incident_date">Incident Date</Label>
              <Input
                id="incident_date"
                type="date"
                value={form.incident_date}
                onChange={(e) => set("incident_date", e.target.value)}
              />
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="location">Location (Optional)</Label>
            <Input
              id="location"
              placeholder="e.g., Classroom 4B, Playground"
              value={form.location}
              onChange={(e) => set("location", e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe the behavior incident in detail..."
              rows={4}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="witnesses">Witnesses (Optional)</Label>
            <Textarea
              id="witnesses"
              placeholder="List any witnesses..."
              rows={2}
              value={form.witnesses}
              onChange={(e) => set("witnesses", e.target.value)}
            />
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || mutation.isPending || configLoading}>
            {mutation.isPending ? "Recording…" : "Record Behavior"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
