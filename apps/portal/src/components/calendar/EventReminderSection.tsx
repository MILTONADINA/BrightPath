import NotificationsIcon from '@mui/icons-material/Notifications';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Box, Typography } from '@mui/material';
import { EventFormData } from './calendarEventTypes';

interface EventReminderSectionProps {
  formData: EventFormData;
  onFormDataChange: (data: EventFormData) => void;
}

export function EventReminderSection({
  formData,
  onFormDataChange,
}: EventReminderSectionProps) {
  return (
    <Box
      sx={{
        display: { sm: 'flex' },
        flexDirection: { sm: 'column' },
        gap: { sm: 2 },
        p: { sm: 2 },
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'action.hover',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <NotificationsIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
        <Label sx={{ fontSize: { sm: '1rem' }, fontWeight: 500 }}>
          Reminder Settings
        </Label>
      </Box>
      <Typography variant="caption" color="text.secondary">
        Calendar reminders and Google Calendar sync are unavailable until a
        delivery scheduler and calendar provider are connected.
      </Typography>

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Label htmlFor="reminder_enabled" sx={{ fontSize: { sm: '0.875rem' } }}>
          Enable Reminders
        </Label>
        <Switch
          id="reminder_enabled"
          disabled
          checked={formData.reminder_enabled}
          onCheckedChange={(checked) =>
            onFormDataChange({ ...formData, reminder_enabled: checked })
          }
        />
      </Box>

      {formData.reminder_enabled && (
        <Box
          sx={{
            display: { sm: 'flex' },
            flexDirection: { sm: 'column' },
            gap: { sm: 1.25 },
          }}
        >
          <Label htmlFor="reminder_hours" sx={{ fontSize: { sm: '0.875rem' } }}>
            Hours Before Event
          </Label>
          <Input
            id="reminder_hours"
            type="number"
            disabled
            min="1"
            max="168"
            value={formData.reminder_hours_before}
            onChange={(e) =>
              onFormDataChange({
                ...formData,
                reminder_hours_before: parseInt(e.target.value),
              })
            }
          />
        </Box>
      )}

      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Label htmlFor="sync_calendar" sx={{ fontSize: { sm: '0.875rem' } }}>
          Sync to Google Calendar
        </Label>
        <Switch
          id="sync_calendar"
          disabled
          checked={formData.sync_to_calendar}
          onCheckedChange={(checked) =>
            onFormDataChange({ ...formData, sync_to_calendar: checked })
          }
        />
      </Box>
    </Box>
  );
}
