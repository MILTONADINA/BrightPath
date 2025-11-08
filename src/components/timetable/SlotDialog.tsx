import { useState, useEffect } from "react";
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
} from "@/hooks/useTimetable";
import { DAYS_OF_WEEK, STANDARD_PERIODS } from "@/types/timetable";
import { useClassSections, useCourses } from "@/hooks/useAcademicData";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { prodConsole } from "@/lib/production-logger";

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

  const [formData, setFormData] = useState({
    class_section_id: "",
    course_id: "",
    teacher_id: "",
    day_of_week: "1",
    start_time: "",
    end_time: "",
    room: "",
    term_id: "",
  });

  useEffect(() => {
    if (slot) {
      setFormData({
        class_section_id: slot.class_section_id,
        course_id: slot.course_id || "",
        teacher_id: slot.teacher_id || "",
        day_of_week: String(slot.day_of_week),
        start_time: slot.start_time,
        end_time: slot.end_time,
        room: slot.room || "",
        term_id: slot.term_id || "",
      });
    } else {
      setFormData({
        class_section_id: "",
        course_id: "",
        teacher_id: "",
        day_of_week: "1",
        start_time: "",
        end_time: "",
        room: "",
        term_id: "",
      });
    }
  }, [slot, open]);

  const handlePeriodSelect = (period: string) => {
    const selected = STANDARD_PERIODS.find((p) => p.label === period);
    if (selected) {
      setFormData({
        ...formData,
        start_time: selected.start_time,
        end_time: selected.end_time,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const submitData = {
      class_section_id: formData.class_section_id,
      course_id: formData.course_id,
      teacher_id: formData.teacher_id || null,
      room: formData.room || null,
      day_of_week: parseInt(formData.day_of_week),
      start_time: formData.start_time,
      end_time: formData.end_time,
      term_id: formData.term_id,
    };

    try {
      if (slot) {
        await updateMutation.mutateAsync({
          id: slot.id,
          data: submitData,
        });
      } else {
        await createMutation.mutateAsync(submitData as any);
      }
      onOpenChange(false);
    } catch (error: unknown) {
      // Error is already shown via toast in the mutation
      prodConsole.error("Failed to save slot:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{slot ? "Edit Timetable Slot" : "Create Timetable Slot"}</DialogTitle>
          <DialogDescription>
            {slot
              ? "Update the slot details. Conflicts will be detected automatically."
              : "Add a new slot to the timetable. The system will check for conflicts."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <div className="space-y-4 py-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">
                The system will automatically detect conflicts with existing slots (same teacher, same time, or same room).
              </AlertDescription>
            </Alert>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="class_section_id">Class *</Label>
                <Select
                  value={formData.class_section_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, class_section_id: value })
                  }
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="course_id">Course *</Label>
                <Select
                  value={formData.course_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, course_id: value })
                  }
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select course" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses?.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.code} - {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="teacher_id">Teacher ID (Optional)</Label>
              <Input
                id="teacher_id"
                placeholder="Enter teacher's user ID (get from profiles table)"
                value={formData.teacher_id}
                onChange={(e) =>
                  setFormData({ ...formData, teacher_id: e.target.value })
                }
              />
              <p className="text-xs text-muted-foreground">
                In a production system, this would be a dropdown of teachers. For now, enter the teacher's ID from the profiles table.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="day_of_week">Day of Week *</Label>
                <Select
                  value={formData.day_of_week}
                  onValueChange={(value) =>
                    setFormData({ ...formData, day_of_week: value })
                  }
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="room">Room Number (Optional)</Label>
                <Input
                  id="room"
                  placeholder="e.g., Lab 1, Room 204"
                  value={formData.room}
                  onChange={(e) =>
                    setFormData({ ...formData, room: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_time">Start Time *</Label>
                <Input
                  id="start_time"
                  type="time"
                  value={formData.start_time}
                  onChange={(e) =>
                    setFormData({ ...formData, start_time: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="end_time">End Time *</Label>
                <Input
                  id="end_time"
                  type="time"
                  value={formData.end_time}
                  onChange={(e) =>
                    setFormData({ ...formData, end_time: e.target.value })
                  }
                  required
                />
              </div>
            </div>
          </div>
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
