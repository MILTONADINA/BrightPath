import LinkIcon from "@mui/icons-material/Link";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import { MEETING_PLATFORMS, EventFormData } from "./calendarEventTypes";

interface EventMeetingSectionProps {
  formData: EventFormData;
  onFormDataChange: (data: EventFormData) => void;
}

export function EventMeetingSection({
  formData,
  onFormDataChange,
}: EventMeetingSectionProps) {
  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { sm: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <LinkIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
        <Label sx={{ fontSize: { sm: '1rem' }, fontWeight: 500 }}>
          Meeting Integration (Optional)
        </Label>
      </Box>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label
          htmlFor="meeting_platform"
          sx={{ fontSize: { sm: '0.875rem' } }}
        >
          Platform
        </Label>
        <Select
          value={formData.meeting_platform}
          onValueChange={(value) =>
            onFormDataChange({ ...formData, meeting_platform: value })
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
      </Box>

      {formData.meeting_platform && (
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
          <Label htmlFor="meeting_url" sx={{ fontSize: { sm: '0.875rem' } }}>
            Meeting Link
          </Label>
          <Input
            id="meeting_url"
            value={formData.meeting_url}
            onChange={(e) =>
              onFormDataChange({ ...formData, meeting_url: e.target.value })
            }
            placeholder="https://meet.google.com/xxx-yyyy-zzz"
            type="url"
          />
        </Box>
      )}
    </Box>
  );
}
