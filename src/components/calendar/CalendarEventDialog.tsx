import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCreateCalendarEvent, useUpdateCalendarEvent, CalendarEvent } from "@/hooks/useCalendarEvents";
import { useClassSections } from "@/hooks/useAcademicData";
import { Loader2, CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface CalendarEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: CalendarEvent;
}

const EVENT_TYPES = [
  { value: "holiday", label: "🏖️ Holiday", color: "#EF4444" },
  { value: "exam", label: "📝 Exam", color: "#F59E0B" },
  { value: "term_start", label: "🎓 Term Start", color: "#10B981" },
  { value: "term_end", label: "🏁 Term End", color: "#6366F1" },
  { value: "meeting", label: "👥 Meeting", color: "#8B5CF6" },
  { value: "sports", label: "⚽ Sports", color: "#06B6D4" },
  { value: "cultural", label: "🎭 Cultural", color: "#EC4899" },
  { value: "custom", label: "📅 Custom", color: "#64748B" },
];

export function CalendarEventDialog({ open, onOpenChange, event }: CalendarEventDialogProps) {
  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const { data: classes } = useClassSections();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    event_type: "custom" as CalendarEvent["event_type"],
    start_date: new Date(),
    end_date: new Date(),
    color: "#64748B",
    class_section_id: "",
  });

  useEffect(() => {
    if (event) {
      setFormData({
        title: event.title,
        description: event.description || "",
        event_type: event.event_type,
        start_date: new Date(event.start_date),
        end_date: new Date(event.end_date),
        color: event.color || "#64748B",
        class_section_id: event.class_section_id || "",
      });
    } else if (!open) {
      setFormData({
        title: "",
        description: "",
        event_type: "custom",
        start_date: new Date(),
        end_date: new Date(),
        color: "#64748B",
        class_section_id: "",
      });
    }
  }, [event, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const eventData = {
      title: formData.title,
      description: formData.description || null,
      event_type: formData.event_type,
      start_date: format(formData.start_date, "yyyy-MM-dd"),
      end_date: format(formData.end_date, "yyyy-MM-dd"),
      color: formData.color,
      class_section_id: formData.class_section_id || null,
      is_recurring: false,
      recurrence_rule: null,
      is_public_holiday: false,
      country_code: null,
    };

    if (event) {
      await updateMutation.mutateAsync({ id: event.id, ...eventData });
    } else {
      await createMutation.mutateAsync(eventData);
    }

    onOpenChange(false);
  };

  const selectedType = EVENT_TYPES.find((t) => t.value === formData.event_type);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{event ? "Edit Event" : "Create Event"}</DialogTitle>
          <DialogDescription>
            {event ? "Update event details" : "Add a new event to the school calendar"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Event title"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="event_type">Event Type *</Label>
            <Select
              value={formData.event_type}
              onValueChange={(value: CalendarEvent["event_type"]) => {
                const type = EVENT_TYPES.find((t) => t.value === value);
                setFormData((prev) => ({
                  ...prev,
                  event_type: value,
                  color: type?.color || "#64748B",
                }));
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_TYPES.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(formData.start_date, "PPP")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.start_date}
                    onSelect={(date) => date && setFormData((prev) => ({ ...prev, start_date: date }))}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>End Date *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {format(formData.end_date, "PPP")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={formData.end_date}
                    onSelect={(date) => date && setFormData((prev) => ({ ...prev, end_date: date }))}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="class">Class (Optional)</Label>
            <Select
              value={formData.class_section_id}
              onValueChange={(value) => setFormData((prev) => ({ ...prev, class_section_id: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Classes</SelectItem>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Event description..."
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || updateMutation.isPending}
              style={{ backgroundColor: selectedType?.color }}
            >
              {(createMutation.isPending || updateMutation.isPending) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : event ? (
                "Update Event"
              ) : (
                "Create Event"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
