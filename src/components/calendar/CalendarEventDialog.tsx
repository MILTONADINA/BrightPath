import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import LinkIcon from "@mui/icons-material/Link";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PeopleIcon from "@mui/icons-material/People";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Calendar as CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

import {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useAddEventAttendees,
  CalendarEvent,
  EventAttendee,
} from "@/hooks/useCalendarEvents";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/useDepartments";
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

const MEETING_PLATFORMS = [
  { value: "google_meet", label: "Google Meet" },
  { value: "zoom", label: "Zoom" },
  { value: "teams", label: "Microsoft Teams" },
  { value: "other", label: "Other" },
];

const ATTENDEE_TYPES = [
  { value: "all_staff", label: "All Staff" },
  { value: "department", label: "Department" },
  { value: "role", label: "By Role" },
  { value: "class", label: "By Class" },
];

export function CalendarEventDialog({
  open,
  onOpenChange,
  event,
}: CalendarEventDialogProps) {
  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const addAttendeesMutation = useAddEventAttendees();
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    event_type: "custom" as CalendarEvent["event_type"],
    start_date: new Date(),
    end_date: new Date(),
    color: "#64748B",
    class_section_id: "",
    meeting_url: "",
    meeting_platform: "",
    sync_to_calendar: false,
    reminder_enabled: true,
    reminder_hours_before: 24,
  });

  const [attendeeSettings, setAttendeeSettings] = useState<{
    attendee_type: "all_staff" | "department" | "role" | "class";
    department_id: string;
    role: string;
    class_section_id: string;
  }>({
    attendee_type: "all_staff",
    department_id: "",
    role: "",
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
        meeting_url: event.meeting_url || "",
        meeting_platform: event.meeting_platform || "",
        sync_to_calendar: event.sync_to_calendar || false,
        reminder_enabled: event.reminder_enabled ?? true,
        reminder_hours_before: event.reminder_hours_before || 24,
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
        meeting_url: "",
        meeting_platform: "",
        sync_to_calendar: false,
        reminder_enabled: true,
        reminder_hours_before: 24,
      });
      setAttendeeSettings({
        attendee_type: "all_staff",
        department_id: "",
        role: "",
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
      class_id: formData.class_id || null,
      is_recurring: false,
      recurrence_rule: null,
      is_public_holiday: false,
      country_code: null,
      meeting_url: formData.meeting_url || null,
      meeting_platform: formData.meeting_platform || null,
      sync_to_calendar: formData.sync_to_calendar,
      reminder_enabled: formData.reminder_enabled,
      reminder_hours_before: formData.reminder_hours_before,
    };

    let eventId: string;
    if (event) {
      await updateMutation.mutateAsync({ id: event.id, ...eventData });
      eventId = event.id;
    } else {
      const created = await createMutation.mutateAsync(eventData);
      eventId = created.id;

      // Add attendees for new events
      const attendee: Omit<
        EventAttendee,
        "id" | "event_id" | "tenant_id" | "created_at" | "updated_at"
      > = {
        attendee_type: attendeeSettings.attendee_type,
        status: "pending",
      };

      if (
        attendeeSettings.attendee_type === "department" &&
        attendeeSettings.department_id
      ) {
        attendee.department_id = attendeeSettings.department_id;
      } else if (
        attendeeSettings.attendee_type === "class" &&
        attendeeSettings.class_id
      ) {
        attendee.class_id = attendeeSettings.class_id;
      } else if (
        attendeeSettings.attendee_type === "role" &&
        attendeeSettings.role
      ) {
        attendee.role = attendeeSettings.role;
      }

      await addAttendeesMutation.mutateAsync({
        eventId,
        attendees: [attendee],
      });
    }

    onOpenChange(false);
  };

  const selectedType = EVENT_TYPES.find((t) => t.value === formData.event_type);
  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl sm:text-2xl">
            {event ? "Edit Event" : "Create New Event"}
          </DialogTitle>
          <DialogDescription className="text-sm sm:text-base">
            {event
              ? "Update the event details below"
              : "Fill in the details to create a new calendar event"}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
          <div className="space-y-2 sm:space-y-2.5">
            <Label htmlFor="title" className="text-base sm:text-sm">
              Event Title
            </Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder="Enter event title"
              required
            />
          </div>

          <div className="space-y-2 sm:space-y-2.5">
            <Label htmlFor="event_type" className="text-base sm:text-sm">
              Event Type
            </Label>
            <Select
              value={formData.event_type}
              onValueChange={(value: CalendarEvent["event_type"]) => {
                const type = EVENT_TYPES.find((t) => t.value === value);
                setFormData({
                  ...formData,
                  event_type: value,
                  color: type?.color || "#64748B",
                });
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-4">
            <div className="space-y-2 sm:space-y-2.5">
              <Label className="text-base sm:text-sm">Start Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal min-h-[44px] sm:min-h-[40px] text-base sm:text-sm",
                      !formData.start_date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                    {formData.start_date
                      ? format(formData.start_date, "PPP")
                      : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.start_date}
                    onSelect={(date) =>
                      date && setFormData({ ...formData, start_date: date })
                    }
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2 sm:space-y-2.5">
              <Label className="text-base sm:text-sm">End Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal min-h-[44px] sm:min-h-[40px] text-base sm:text-sm",
                      !formData.end_date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-5 w-5 sm:h-4 sm:w-4" />
                    {formData.end_date
                      ? format(formData.end_date, "PPP")
                      : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.end_date}
                    onSelect={(date) =>
                      date && setFormData({ ...formData, end_date: date })
                    }
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Meeting Integration */}
          <div className="space-y-4 sm:space-y-4 p-4 sm:p-4 border rounded-lg bg-muted/30">
            <div className="flex items-center gap-2">
              <LinkIcon className="h-5 w-5 sm:h-5 sm:w-5" />
              <Label className="text-base sm:text-base font-medium">
                Meeting Integration (Optional)
              </Label>
            </div>

            <div className="space-y-2 sm:space-y-2.5">
              <Label
                htmlFor="meeting_platform"
                className="text-base sm:text-sm"
              >
                Platform
              </Label>
              <Select
                value={formData.meeting_platform}
                onValueChange={(value) =>
                  setFormData({ ...formData, meeting_platform: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select platform" />
                </SelectTrigger>
                <SelectContent>
                  {MEETING_PLATFORMS.map((platform) => (
                    <SelectItem key={platform.value} value={platform.value}>
                      {platform.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {formData.meeting_platform && (
              <div className="space-y-2 sm:space-y-2.5">
                <Label htmlFor="meeting_url" className="text-base sm:text-sm">
                  Meeting Link
                </Label>
                <Input
                  id="meeting_url"
                  value={formData.meeting_url}
                  onChange={(e) =>
                    setFormData({ ...formData, meeting_url: e.target.value })
                  }
                  placeholder="https://meet.google.com/xxx-yyyy-zzz"
                  type="url"
                />
              </div>
            )}
          </div>

          {/* Reminder Settings */}
          <div className="space-y-4 sm:space-y-4 p-4 sm:p-4 border rounded-lg bg-muted/30">
            <div className="flex items-center gap-2">
              <NotificationsIcon className="h-5 w-5 sm:h-5 sm:w-5" />
              <Label className="text-base sm:text-base font-medium">
                Reminder Settings
              </Label>
            </div>

            <div className="flex items-center justify-between">
              <Label
                htmlFor="reminder_enabled"
                className="text-base sm:text-sm"
              >
                Enable Reminders
              </Label>
              <Switch
                id="reminder_enabled"
                checked={formData.reminder_enabled}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, reminder_enabled: checked })
                }
              />
            </div>

            {formData.reminder_enabled && (
              <div className="space-y-2 sm:space-y-2.5">
                <Label
                  htmlFor="reminder_hours"
                  className="text-base sm:text-sm"
                >
                  Hours Before Event
                </Label>
                <Input
                  id="reminder_hours"
                  type="number"
                  min="1"
                  max="168"
                  value={formData.reminder_hours_before}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      reminder_hours_before: parseInt(e.target.value),
                    })
                  }
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <Label htmlFor="sync_calendar" className="text-base sm:text-sm">
                Sync to Google Calendar
              </Label>
              <Switch
                id="sync_calendar"
                checked={formData.sync_to_calendar}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, sync_to_calendar: checked })
                }
              />
            </div>
          </div>

          {/* Attendees (only for new events) */}
          {!event && (
            <div className="space-y-4 sm:space-y-4 p-4 sm:p-4 border rounded-lg bg-muted/30">
              <div className="flex items-center gap-2">
                <PeopleIcon className="h-5 w-5 sm:h-5 sm:w-5" />
                <Label className="text-base sm:text-base font-medium">
                  Who Should Receive Reminders?
                </Label>
              </div>

              <div className="space-y-2 sm:space-y-2.5">
                <Label className="text-base sm:text-sm">Attendee Type</Label>
                <Select
                  value={attendeeSettings.attendee_type}
                  onValueChange={(value) =>
                    setAttendeeSettings({
                      ...attendeeSettings,
                      attendee_type: value as
                        | "all_staff"
                        | "department"
                        | "role"
                        | "class",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ATTENDEE_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {attendeeSettings.attendee_type === "department" && (
                <div className="space-y-2">
                  <Label>Department</Label>
                  <Select
                    value={attendeeSettings.department_id}
                    onValueChange={(value) =>
                      setAttendeeSettings({
                        ...attendeeSettings,
                        department_id: value,
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                    <SelectContent>
                      {departments?.map((dept) => (
                        <SelectItem key={dept.id} value={dept.id}>
                          {dept.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {attendeeSettings.attendee_type === "class" && (
                <div className="space-y-2">
                  <Label>Class</Label>
                  <Select
                    value={attendeeSettings.class_id}
                    onValueChange={(value) =>
                      setAttendeeSettings({
                        ...attendeeSettings,
                        class_id: value,
                      })
                    }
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
                </div>
              )}

              {attendeeSettings.attendee_type === "role" && (
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select
                    value={attendeeSettings.role}
                    onValueChange={(value) =>
                      setAttendeeSettings({ ...attendeeSettings, role: value })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select role" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="teacher">Teacher</SelectItem>
                      <SelectItem value="hod">HOD</SelectItem>
                      <SelectItem value="principal">Principal</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="parent">Parent</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {formData.class_id && (
            <div className="space-y-2">
              <Label htmlFor="class">Associated Class (Optional)</Label>
              <Select
                value={formData.class_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, class_id: value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a class" />
                </SelectTrigger>
                <SelectContent>
                  {classes?.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Enter event description"
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="min-h-[44px] sm:min-h-[40px] w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              style={{ backgroundColor: selectedType?.color }}
              className="text-primary-foreground min-h-[44px] sm:min-h-[40px] w-full sm:w-auto"
            >
              {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              {event ? "Update Event" : "Create Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
