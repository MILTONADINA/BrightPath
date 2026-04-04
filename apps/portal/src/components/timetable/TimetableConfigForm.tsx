import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Box } from "@mui/material";

export interface TimetableConfig {
  termId: string;
  startTime: string;
  endTime: string;
  periodDuration: number;
  lunchStart: string;
  lunchDuration: number;
  breakStart: string;
  breakDuration: number;
  daysOfWeek: number[];
}

interface TimetableConfigFormProps {
  config: TimetableConfig;
  setConfig: (config: TimetableConfig) => void;
  terms?: Array<{ id: string; name: string }>;
}

export function TimetableConfigForm({ config, setConfig, terms }: TimetableConfigFormProps) {
  return (
    <>
      {/* Basic Configuration */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Basic Settings</Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="term">Academic Term *</Label>
            <Select value={config.termId} onValueChange={(value) => setConfig({ ...config, termId: value })}>
              <SelectTrigger id="term" sx={{ bgcolor: 'background.default' }}>
                <SelectValue placeholder="Select term" />
              </SelectTrigger>
              <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="periodDuration">Period Duration (minutes)</Label>
            <Input
              id="periodDuration"
              type="number"
              min="30"
              max="90"
              value={config.periodDuration}
              onChange={(e) => setConfig({ ...config, periodDuration: parseInt(e.target.value) })}
            />
          </Box>
        </Box>
      </Box>

      {/* School Day Times */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Day Schedule</Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="startTime">Start Time</Label>
            <Input
              id="startTime"
              type="time"
              value={config.startTime}
              onChange={(e) => setConfig({ ...config, startTime: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="endTime">End Time</Label>
            <Input
              id="endTime"
              type="time"
              value={config.endTime}
              onChange={(e) => setConfig({ ...config, endTime: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="breakStart">Morning Break</Label>
            <Input
              id="breakStart"
              type="time"
              value={config.breakStart}
              onChange={(e) => setConfig({ ...config, breakStart: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="breakDuration">Break Duration (min)</Label>
            <Input
              id="breakDuration"
              type="number"
              min="10"
              max="30"
              value={config.breakDuration}
              onChange={(e) => setConfig({ ...config, breakDuration: parseInt(e.target.value) })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="lunchStart">Lunch Time</Label>
            <Input
              id="lunchStart"
              type="time"
              value={config.lunchStart}
              onChange={(e) => setConfig({ ...config, lunchStart: e.target.value })}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="lunchDuration">Lunch Duration (min)</Label>
            <Input
              id="lunchDuration"
              type="number"
              min="30"
              max="90"
              value={config.lunchDuration}
              onChange={(e) => setConfig({ ...config, lunchDuration: parseInt(e.target.value) })}
            />
          </Box>
        </Box>
      </Box>

      {/* Days of Week */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Days</Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          {[
            { value: 1, label: "Monday" },
            { value: 2, label: "Tuesday" },
            { value: 3, label: "Wednesday" },
            { value: 4, label: "Thursday" },
            { value: 5, label: "Friday" },
            { value: 6, label: "Saturday" },
          ].map(({ value, label }) => (
            <Box key={value} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id={`day-${value}`}
                checked={config.daysOfWeek.includes(value)}
                onCheckedChange={(checked) => {
                  if (checked) {
                    setConfig({ ...config, daysOfWeek: [...config.daysOfWeek, value].sort() });
                  } else {
                    setConfig({ ...config, daysOfWeek: config.daysOfWeek.filter(d => d !== value) });
                  }
                }}
              />
              <Label htmlFor={`day-${value}`} sx={{ cursor: 'pointer' }}>{label}</Label>
            </Box>
          ))}
        </Box>
      </Box>
    </>
  );
}
