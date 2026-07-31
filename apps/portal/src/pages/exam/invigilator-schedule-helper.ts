export interface ExamTimetableEntry {
    id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    duration_minutes?: number;
    subjects?: { name: string };
    grade_levels?: { name: string };
    invigilator_assignments?: { count: number };
}

export interface InvigilatorAssignment {
    id: string;
    exam_timetable_entries?: ExamTimetableEntry; // backend Prisma relation key is plural
    // STAFF_IDENTITY_SELECT projects profiles.full_name. Keep the older users
    // fields optional while mixed-version responses drain from caches.
    staff?: {
        profiles?: { full_name?: string | null } | null;
        users?: { first_name?: string | null; last_name?: string | null } | null;
    } | null;
    role: InvigilatorRole;
    room: string;
    notes?: string;
}

export type InvigilatorRole = 'invigilator' | 'chief_invigilator' | 'relief';

// @db.Time serializes to an ISO string (`...T09:00:00Z`) or bare `HH:mm[:ss]`; slice out HH:mm — never `new Date`, which TZ-shifts a bare time-of-day.
export function formatDbTime(t?: string | null): string {
    const s = String(t ?? ''), i = s.indexOf('T');
    return i === -1 ? s.slice(0, 5) : s.slice(i + 1, i + 6);
}
