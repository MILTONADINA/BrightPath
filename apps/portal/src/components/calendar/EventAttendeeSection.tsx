import PeopleIcon from "@mui/icons-material/People";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Box } from "@mui/material";
import { ATTENDEE_TYPES, AttendeeSettings } from "./calendarEventTypes";

interface EventAttendeeSectionProps {
  attendeeSettings: AttendeeSettings;
  onAttendeeSettingsChange: (settings: AttendeeSettings) => void;
  departments?: { id: string; name: string }[];
  classes?: { id: string; name: string }[];
}

export function EventAttendeeSection({
  attendeeSettings,
  onAttendeeSettingsChange,
  departments,
  classes,
}: EventAttendeeSectionProps) {
  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 }, p: { sm: 2 }, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <PeopleIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
        <Label sx={{ fontSize: { sm: '1rem' }, fontWeight: 500 }}>
          Who Should Receive Reminders?
        </Label>
      </Box>

      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1.25 } }}>
        <Label sx={{ fontSize: { sm: '0.875rem' } }}>Attendee Type</Label>
        <Select
          value={attendeeSettings.attendee_type}
          onValueChange={(value) =>
            onAttendeeSettingsChange({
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
      </Box>

      {attendeeSettings.attendee_type === "department" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Department</Label>
          <Select
            value={attendeeSettings.department_id}
            onValueChange={(value) =>
              onAttendeeSettingsChange({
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
        </Box>
      )}

      {attendeeSettings.attendee_type === "class" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Class</Label>
          <Select
            value={attendeeSettings.class_section_id}
            onValueChange={(value) =>
              onAttendeeSettingsChange({
                ...attendeeSettings,
                class_section_id: value,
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
        </Box>
      )}

      {attendeeSettings.attendee_type === "role" && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Role</Label>
          <Select
            value={attendeeSettings.role}
            onValueChange={(value) =>
              onAttendeeSettingsChange({ ...attendeeSettings, role: value })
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
        </Box>
      )}
    </Box>
  );
}
