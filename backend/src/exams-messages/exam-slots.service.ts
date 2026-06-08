import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Shape the portal renders for an exam timetable slot
 * (apps/portal/src/lib/api/teacher/assessments-and-grades.ts → ExamSlot).
 */
export interface ExamSlotView {
  id: string;
  course_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  venue: string | null;
  invigilator_id: string | null;
  term_id: string;
  tenant_id: string;
  created_at: string;
  courses?: { code: string; name: string };
  terms?: { name: string };
  profiles?: { full_name: string };
}

/**
 * ExamSlotsService — projects exam_timetable_entries (with their parent
 * exam_sessions term + subject + first invigilator) into the flat ExamSlot
 * shape the portal's teacher exam-timetable page expects.
 */
@Injectable()
export class ExamSlotsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async listSlots(userId: string, termId?: string): Promise<ExamSlotView[]> {
    const tenantId = await this.resolveTenant(userId);
    if (!tenantId) return [];

    const entries = await this.prisma.exam_timetable_entries.findMany({
      where: {
        tenant_id: tenantId,
        ...(termId ? { exam_sessions: { term_id: termId } } : {}),
      },
      take: 100,
      orderBy: { exam_date: 'asc' },
      include: {
        subjects: { select: { code: true, name: true } },
        exam_sessions: {
          select: { term_id: true, terms: { select: { name: true } } },
        },
        invigilator_assignments: {
          take: 1,
          select: { staff: { select: { profile_id: true } } },
        },
      },
    });

    return entries.map((e) => this.toView(e, tenantId));
  }

  private toView(
    e: ExamTimetableEntryWithRelations,
    tenantId: string,
  ): ExamSlotView {
    const invigilatorProfileId =
      e.invigilator_assignments[0]?.staff?.profile_id ?? null;
    return {
      id: e.id,
      course_id: e.subject_id,
      exam_date: e.exam_date.toISOString().slice(0, 10),
      start_time: e.start_time.toISOString().slice(11, 19),
      end_time: e.end_time.toISOString().slice(11, 19),
      venue: e.venue,
      invigilator_id: invigilatorProfileId,
      term_id: e.exam_sessions.term_id ?? '',
      tenant_id: tenantId,
      created_at: e.created_at.toISOString(),
      courses: e.subjects
        ? { code: e.subjects.code, name: e.subjects.name }
        : undefined,
      terms: e.exam_sessions.terms
        ? { name: e.exam_sessions.terms.name }
        : undefined,
    };
  }
}

interface ExamTimetableEntryWithRelations {
  id: string;
  subject_id: string;
  exam_date: Date;
  start_time: Date;
  end_time: Date;
  venue: string | null;
  created_at: Date;
  subjects: { code: string; name: string } | null;
  exam_sessions: {
    term_id: string | null;
    terms: { name: string } | null;
  };
  invigilator_assignments: { staff: { profile_id: string | null } | null }[];
}
