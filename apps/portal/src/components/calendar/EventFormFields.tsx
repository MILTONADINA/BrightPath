import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import { CalendarEvent } from "@/hooks/useCalendarEvents";
import { EVENT_TYPES, EventFormData } from "./calendarEventTypes";

interface EventFormFieldsProps {
  formData: EventFormData;
  onFormDataChange: (data: EventFormData) => void;
  classes?: { id: string; name: string }[];
}

export function EventFormFields({
  formData,
  onFormDataChange,
  classes,
}: EventFormFieldsProps) {
  return (
    <>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label htmlFor="title" sx={{ fontSize: { sm: '0.875rem' } }}>
          Event Title
        </Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) =>
            onFormDataChange({ ...formData, title: e.target.value })
          }
          placeholder="Enter event title"
          required
        />
      </Box>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label htmlFor="event_type" sx={{ fontSize: { sm: '0.875rem' } }}>
          Event Type
        </Label>
        <Select
          value={formData.event_type}
          onValueChange={(value: CalendarEvent["event_type"]) => {
            const type = EVENT_TYPES.find((t) => t.value === value);
            onFormDataChange({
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
      </Box>

      {formData.class_section_id && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="class">Associated Class (Optional)</Label>
          <Select
            value={formData.class_section_id}
            onValueChange={(value) =>
              onFormDataChange({ ...formData, class_section_id: value })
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
        </Box>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) =>
            onFormDataChange({ ...formData, description: e.target.value })
          }
          placeholder="Enter event description"
          rows={3}
        />
      </Box>
    </>
  );
}
