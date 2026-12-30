import { type UxStatusTone } from '@/components/ux';
import type { AttendanceStatusKey } from './attendance-status-ux';

/** Semantic tone and visible text per attendance status. */
export const ATTENDANCE_STATUS_UX: Readonly<Record<AttendanceStatusKey, { tone: UxStatusTone; label: string }>> = Object.freeze({
  present: { tone: 'success', label: 'Present' },
  absent: { tone: 'error', label: 'Absent' },
  late: { tone: 'warning', label: 'Late' },
  excused: { tone: 'info', label: 'Excused' },
  unmarked: { tone: 'neutral', label: 'Not marked' },
});
