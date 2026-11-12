/**
 * Feature 40 FR-001 / FR-002 / FR-018 on the attendance pages: attendance
 * statuses render as StatusChip (icon + text), never as an ad-hoc colour.
 * Count tiles keep the number in text.primary; the meaning is carried by the
 * chip's text label, so it survives colour removal.
 */
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { StatusChip, type UxStatusTone } from '@/components/ux';

export type AttendanceStatusKey = 'present' | 'absent' | 'late' | 'excused' | 'unmarked';

/** Semantic tone and visible text per attendance status. */
export const ATTENDANCE_STATUS_UX: Readonly<Record<AttendanceStatusKey, { tone: UxStatusTone; label: string }>> = Object.freeze({
  present: { tone: 'success', label: 'Present' },
  absent: { tone: 'error', label: 'Absent' },
  late: { tone: 'warning', label: 'Late' },
  excused: { tone: 'info', label: 'Excused' },
  unmarked: { tone: 'neutral', label: 'Not marked' },
});

export function attendanceStatusUx(status: string): { tone: UxStatusTone; label: string } {
  return (ATTENDANCE_STATUS_UX as Record<string, { tone: UxStatusTone; label: string }>)[status] ?? ATTENDANCE_STATUS_UX.unmarked;
}

export function AttendanceStatusChip({ status, size = 'small' }: { status: string; size?: 'small' | 'medium' }) {
  const ux = attendanceStatusUx(status);
  return <StatusChip tone={ux.tone} label={ux.label} size={size} />;
}

export interface AttendanceCountTile {
  key: string;
  /** Visible label; for a status tile it is the chip text. */
  label: string;
  value: ReactNode;
  /** A status tile renders its label as a StatusChip; omit for neutral totals. */
  status?: AttendanceStatusKey;
}

/**
 * A responsive grid of count tiles: one column at 360 px, two at tablet,
 * up to four at portal width, so nothing is lost horizontally at 200 percent text.
 */
export function AttendanceCountTiles({ tiles, label }: { tiles: ReadonlyArray<AttendanceCountTile>; label: string }) {
  return (
    <Box
      component="ul"
      aria-label={label}
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
      }}
    >
      {tiles.map((t) => (
        <Paper component="li" key={t.key} variant="outlined" data-ux-count-tile={t.key} sx={{ p: 2, minWidth: 0 }}>
          {t.status ? (
            <StatusChip tone={ATTENDANCE_STATUS_UX[t.status].tone} label={t.label} size="small" />
          ) : (
            <Typography component="p" variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
              {t.label}
            </Typography>
          )}
          <Typography component="div" sx={{ mt: 1, fontSize: '1.5rem', fontWeight: 700, color: 'text.primary' }}>
            {t.value}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}
