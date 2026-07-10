/**
 * Timetable slot card and current/next class banner components
 */

import AccessTimeIcon from "@mui/icons-material/AccessTime";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PersonIcon from "@mui/icons-material/Person";
import PlaceIcon from "@mui/icons-material/Place";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";

// Mirrors the backend getClassSchedule() row (timetable_entries with nested
// includes). day_of_week is a lowercase day-NAME ('monday'..'sunday'); the
// subject lives on subjects.name and the teacher on staff.profiles.full_name.
export interface TimetableSlot {
  id: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room?: string | null;
  subjects?: { name?: string | null; code?: string | null } | null;
  staff?: { profiles?: { full_name?: string | null } | null } | null;
}

// ─── Current / Next Class Banner ─────────────────────────────────────────────

interface ClassBannerProps {
  currentPeriod: TimetableSlot | undefined;
  nextPeriod: TimetableSlot | undefined;
}

export function ClassBanner({ currentPeriod, nextPeriod }: ClassBannerProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' }, display: 'grid', gap: 2 }}>
      {currentPeriod && (
        <Card sx={{ border: 2, borderColor: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.05) }}>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AccessTimeIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              Now
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{currentPeriod.subjects?.name || "Class"}</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                {currentPeriod.start_time} - {currentPeriod.end_time}
              </Box>
              {currentPeriod.room && (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <PlaceIcon sx={{ height: 12, width: 12 }} />
                  Room {currentPeriod.room}
                </Box>
              )}
            </Box>
            {currentPeriod.staff?.profiles?.full_name && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PersonIcon sx={{ height: 12, width: 12 }} />
                {currentPeriod.staff.profiles.full_name}
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {nextPeriod && !currentPeriod && (
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AccessTimeIcon sx={{ height: 16, width: 16 }} />
              Next Class
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{nextPeriod.subjects?.name || "Class"}</Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                {nextPeriod.start_time} - {nextPeriod.end_time}
              </Box>
              {nextPeriod.room && (
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <PlaceIcon sx={{ height: 12, width: 12 }} />
                  Room {nextPeriod.room}
                </Box>
              )}
            </Box>
          </CardContent>
        </Card>
      )}

      {!currentPeriod && !nextPeriod && (
        <Card>
          <CardContent sx={{ py: 3, textAlign: 'center' }}>
            <Box component="p" sx={{ color: 'text.secondary' }}>No more classes today</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}

// ─── Single Slot Row ─────────────────────────────────────────────────────────

interface SlotRowProps {
  slot: TimetableSlot;
  isCurrent: boolean;
}

export function SlotRow({ slot, isCurrent }: SlotRowProps) {
  return (
    <div>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ fontFamily: 'monospace', fontSize: '0.875rem', bgcolor: 'action.hover', px: 1.5, py: 1, borderRadius: 1, minWidth: '110px', textAlign: 'center' }}>
          {slot.start_time} - {slot.end_time}
        </Box>
        <div>
          <Box component="p" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
            {slot.subjects?.name || "Class"}
            {slot.subjects?.code && (
              <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
                {slot.subjects.code}
              </Badge>
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
            {slot.room && (
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PlaceIcon sx={{ height: 12, width: 12 }} />
                Room {slot.room}
              </Box>
            )}
            {slot.staff?.profiles?.full_name && (
              <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PersonIcon sx={{ height: 12, width: 12 }} />
                {slot.staff.profiles.full_name}
              </Box>
            )}
          </Box>
        </div>
      </Box>
      {isCurrent && (
        <Badge variant="default">Current</Badge>
      )}
    </div>
  );
}
