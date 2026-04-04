import AccessTimeIcon from "@mui/icons-material/AccessTime";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import PlaceIcon from "@mui/icons-material/Place";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

export interface TimetableSlot {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  room_number?: string;
  courses?: {
    id: string;
    name: string;
    code: string;
  } | null;
  class_sections?: {
    id: string;
    name: string;
  } | null;
}

interface TimetableSlotCardProps {
  slot: TimetableSlot;
  isCurrentSlot: boolean;
}

export function TimetableSlotCard({ slot, isCurrentSlot }: TimetableSlotCardProps) {
  return (
    <div>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'action.hover', px: 1.5, py: 1, borderRadius: 1, minWidth: '110px', textAlign: 'center' }}>
          {slot.start_time} - {slot.end_time}
        </Box>
        <div>
          <Box component="p" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            {slot.courses?.name || "Class"}
            {slot.courses?.code && (
              <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                {slot.courses.code}
              </Badge>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
            <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <PeopleIcon sx={{ height: 12, width: 12 }} />
              {slot.class_sections?.name || "Class"}
            </Box>
            {slot.room_number && (
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PlaceIcon sx={{ height: 12, width: 12 }} />
                Room {slot.room_number}
              </Box>
            )}
          </Box>
        </div>
      </Box>
      {isCurrentSlot && (
        <Badge variant="default">Current</Badge>
      )}
    </div>
  );
}
