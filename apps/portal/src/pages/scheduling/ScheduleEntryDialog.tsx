import React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";

const DAYS_OF_WEEK = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
];

const TIME_SLOTS = [
  { start: "08:00", end: "09:00", period: 1 },
  { start: "09:00", end: "10:00", period: 2 },
  { start: "10:00", end: "11:00", period: 3 },
  { start: "11:00", end: "12:00", period: 4 },
  { start: "13:00", end: "14:00", period: 5 },
  { start: "14:00", end: "15:00", period: 6 },
  { start: "15:00", end: "16:00", period: 7 },
];

interface ScheduleFormData {
  class_id: string;
  subject_id: string;
  teacher_id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  period_number: number;
  room: string;
}

interface ScheduleEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: ScheduleFormData;
  setFormData: React.Dispatch<React.SetStateAction<ScheduleFormData>>;
  timetableName: string;
  classes: Array<{ id: string; name: string }> | undefined;
  subjects: Array<{ id: string; code: string; name: string }> | undefined;
  teachers: Array<{ id: string; profiles?: { full_name?: string } }> | undefined;
  onSubmit: (e: React.FormEvent) => void;
  isPending: boolean;
}

export function ScheduleEntryDialog({
  open,
  onOpenChange,
  formData,
  setFormData,
  timetableName,
  classes,
  subjects,
  teachers,
  onSubmit,
  isPending,
}: ScheduleEntryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Entry
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Create Schedule Entry</DialogTitle>
            <DialogDescription>
              Add a new timetable entry for {timetableName}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Class *</Label>
              <Select
                value={formData.class_id}
                onValueChange={(value) => setFormData({ ...formData, class_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Subject *</Label>
              <Select
                value={formData.subject_id}
                onValueChange={(value) => setFormData({ ...formData, subject_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects?.map((subject) => (
                    <SelectItem key={subject.id} value={subject.id}>
                      {subject.code} - {subject.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Teacher</Label>
              <Select
                value={formData.teacher_id}
                onValueChange={(value) => setFormData({ ...formData, teacher_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select teacher (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {teachers?.map((teacher) => (
                    <SelectItem key={teacher.id} value={teacher.id}>
                      {teacher.profiles?.full_name || "Unknown"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Day *</Label>
              <Select
                value={formData.day_of_week}
                onValueChange={(value) => setFormData({ ...formData, day_of_week: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select day" />
                </SelectTrigger>
                <SelectContent>
                  {DAYS_OF_WEEK.map((day) => (
                    <SelectItem key={day.value} value={day.value}>
                      {day.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label>Time Slot *</Label>
              <Select
                value={`${formData.start_time}-${formData.end_time}-${formData.period_number}`}
                onValueChange={(value) => {
                  const [start, end, period] = value.split("-");
                  setFormData({
                    ...formData,
                    start_time: start,
                    end_time: end,
                    period_number: parseInt(period) || 1
                  });
                }}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select time" />
                </SelectTrigger>
                <SelectContent>
                  {TIME_SLOTS.map((slot) => (
                    <SelectItem key={`${slot.start}-${slot.end}`} value={`${slot.start}-${slot.end}-${slot.period}`}>
                      Period {slot.period}: {slot.start} - {slot.end}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Creating..." : "Create Entry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export { DAYS_OF_WEEK, TIME_SLOTS };
export type { ScheduleFormData };
