import { useState, useEffect } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateTimetableSlot,
  useUpdateTimetableSlot,
  type TimetableSlotWithDetails,
  type TimetableEntryFormData,
} from "@/hooks/useTimetable";
import { useActiveTimetable } from "@/hooks/useScheduleCreator";
import { useStaff } from "@/hooks/queries/useStaff";
import { DAYS_OF_WEEK, STANDARD_PERIODS } from "@/types/timetable";
import { useClassSections, useCourses } from "@/hooks/useAcademicData";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { prodConsole } from "@/lib/production-logger";
import { Box } from "@mui/material";
import { emptySlotForm, periodNumberForStart, type SlotFormState } from "./slotForm";

interface CreateSlotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slot?: TimetableSlotWithDetails | undefined;
}

export function CreateSlotDialog({ open, onOpenChange, slot }: CreateSlotDialogProps) {
  const createMutation = useCreateTimetableSlot();
  const updateMutation = useUpdateTimetableSlot();
  const { data: classSections } = useClassSections();
  const { data: courses } = useCourses();
  const { data: activeTimetable } = useActiveTimetable();
  const { data: staff } = useStaff();
  const teachers = Array.isArray(staff) ? staff : [];

  const [formData, setFormData] = useState<SlotFormState>(emptySlotForm);

  useEffect(() => {
    if (slot) {
      setFormData({
        class_section_id: slot.class_section_id,
        subject_id: slot.subject_id || "",
        teacher_id: slot.teacher_id || "",
        day_of_week: slot.day_of_week || "monday",
        start_time: slot.start_time,
        end_time: slot.end_time,
        room: slot.room || "",
        period_number: slot.period_number ?? periodNumberForStart(slot.start_time),
      });
    } else {
      setFormData(emptySlotForm);
    }
  }, [slot, open]);

  const handlePeriodSelect = (period: string) => {
    const idx = STANDARD_PERIODS.findIndex((p) => p.label === period);
    if (idx >= 0) {
      const selected = STANDARD_PERIODS[idx];
      setFormData((prev) => ({
        ...prev,
        start_time: selected.start_time,
        end_time: selected.end_time,
        period_number: idx + 1,
      }));
    }
  };

  // timetable_id is required by CreateTimetableEntryDto.
  const timetableId = slot?.timetable_id ?? activeTimetable?.id ?? "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timetableId) {
      prodConsole.error("Cannot save slot: no active timetable resolved");
      return;
    }

    const submitData: Omit<TimetableEntryFormData, "tenant_id" | "id"> = {
      timetable_id: timetableId,
      class_section_id: formData.class_section_id,
      subject_id: formData.subject_id || null,
      teacher_id: formData.teacher_id || null,
      room: formData.room || null,
      day_of_week: formData.day_of_week,
      period_number: formData.period_number || periodNumberForStart(formData.start_time),
      start_time: formData.start_time,
      end_time: formData.end_time,
    };

    try {
      if (slot) {
        await updateMutation.mutateAsync({ id: slot.id, data: submitData });
      } else {
        await createMutation.mutateAsync(submitData);
      }
      onOpenChange(false);
    } catch (error: unknown) {
      // Error is already shown via toast in the mutation
      prodConsole.error("Failed to save slot:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>{slot ? "Edit Timetable Slot" : "Create Timetable Slot"}</DialogTitle>
          <DialogDescription>
            {slot
              ? "Update the slot details. Conflicts will be detected automatically."
              : "Add a new slot to the timetable. The system will check for conflicts."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription sx={{ fontSize: '0.75rem' }}>
                The system will automatically detect conflicts with existing slots (same teacher, same time, or same room).
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="class_section_id">Class *</Label>
                <Select
                  value={formData.class_section_id}
                  onValueChange={(value) => setFormData({ ...formData, class_section_id: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classSections?.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {section.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="subject_id">Subject *</Label>
                <Select
                  value={formData.subject_id}
                  onValueChange={(value) => setFormData({ ...formData, subject_id: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select subject" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses?.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.code} - {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="teacher_id">Teacher (Optional)</Label>
              <Select
                value={formData.teacher_id}
                onValueChange={(value) => setFormData({ ...formData, teacher_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select teacher" />
                </SelectTrigger>
                <SelectContent>
                  {/* value MUST be staff.id: timetable_entries.teacher_id is a
                      staff FK (assertTimetableEntryFksInTenant checks staff.id),
                      and edit-mode preselect (slot.teacher_id) is a staff.id too.
                      Sending user_id 404s "Teacher not found" and blanks edits. */}
                  {teachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.profiles?.full_name ||
                        [t.users?.first_name, t.users?.last_name].filter(Boolean).join(" ") ||
                        t.staff_number}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="day_of_week">Day of Week *</Label>
                <Select
                  value={formData.day_of_week}
                  onValueChange={(value) => setFormData({ ...formData, day_of_week: value })}
                  required
                >
                  <SelectTrigger>
                    <SelectValue />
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

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="room">Room Number (Optional)</Label>
                <Input
                  id="room"
                  placeholder="e.g., Lab 1, Room 204"
                  value={formData.room}
                  onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                />
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Period (Quick Select)</Label>
              <Select onValueChange={handlePeriodSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a standard period" />
                </SelectTrigger>
                <SelectContent>
                  {STANDARD_PERIODS.map((period) => (
                    <SelectItem key={period.label} value={period.label}>
                      {period.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="start_time">Start Time *</Label>
                <Input
                  id="start_time"
                  type="time"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="end_time">End Time *</Label>
                <Input
                  id="end_time"
                  type="time"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  required
                />
              </Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {(createMutation.isPending || updateMutation.isPending) && "Saving..."}
              {!createMutation.isPending && !updateMutation.isPending && (slot ? "Update Slot" : "Create Slot")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
