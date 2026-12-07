import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildExamSeatingPlan } from './exams-seating-plan.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { fetchStudentSeating } from './exams-student-seating.helper';
import { requireEntrySchoolStudents } from './exams-seating-students.helper';
import {
  examEntryScopeWhere,
  examPersonScopeWhere,
  requireScopedExamEntry,
} from './exams-scope.helper';

// R79: a seating plan is generated for up to GenerateSeatingDto's
// @ArrayMaxSize(2000) student_ids, but both read paths capped at 100 rows and
// the GET endpoint exposes no pagination — so seats 101+ were unreachable and a
// 400-candidate sitting printed a chart covering only the first hall. The plan
// is inherently bounded by that DTO cap, so read the whole plan back and keep
// the cap aligned with it rather than inventing a pagination contract the
// portal/PDF generator cannot page through.
const MAX_SEATING_ROWS = 2000;

@Injectable()
export class ExamsSeatingService {
  constructor(private prisma: PrismaService) {}

  async getSeating(
    entryId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
  ) {
    // The entry must be in the caller's school before any seat is read.
    await requireScopedExamEntry(this.prisma, entryId, tenantId, scope);
    return this.prisma.exam_seating.findMany({
      where: {
        exam_timetable_entry_id: entryId,
        tenant_id: tenantId,
        exam_timetable_entries: examEntryScopeWhere(scope),
        students: {
          tenant_id: tenantId,
          deleted_at: null,
          ...examPersonScopeWhere(scope),
        },
      },
      take: MAX_SEATING_ROWS,
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      orderBy: [{ room: 'asc' }, { seat_number: 'asc' }],
    });
  }

  async generateSeating(
    input: {
      exam_timetable_entry_id: string;
      student_ids: string[];
      rooms: Array<{
        name: string;
        capacity: number;
        rows: number;
        columns: number;
      }>;
    },
    tenantId: string | undefined,
    scope: ActorOrganizationScope,
  ) {
    // Fail closed: the caller tenant must be supplied. Without it we cannot
    // scope the entry/student lookups, so refuse rather than fall back to the
    // (foreign) entry's tenant_id — the original cross-tenant write+read hole.
    if (!tenantId) throw new NotFoundException('Entry not found');

    // Scope the timetable entry to the caller's tenant. Using findFirst with a
    // tenant_id filter prevents deriving tenant from a foreign entry id; a miss
    // 404s without leaking whether the id exists in another tenant.
    // The entry's session must also be in the caller's school (404 otherwise).
    const entry = await this.prisma.exam_timetable_entries.findFirst({
      where: {
        id: input.exam_timetable_entry_id,
        tenant_id: tenantId,
        ...examEntryScopeWhere(scope),
      },
    });
    if (!entry) throw new NotFoundException('Entry not found');
    const studentIds = await requireEntrySchoolStudents(
      this.prisma,
      entry.exam_session_id,
      tenantId,
      scope,
      input.student_ids,
    );

    // R78: seat numbers restart at 1 per room entry, so two rooms sharing a name
    // emit the same (exam_timetable_entry_id, room, seat_number) key and violate
    // @@unique([exam_timetable_entry_id, room, seat_number]) → unhandled P2002 →
    // a permanent 500 for that exam. Reject the bad input by name instead of
    // silently merging the rooms — the operator must fix their room list.
    const seenRoomNames = new Set<string>();
    for (const room of input.rooms) {
      if (seenRoomNames.has(room.name)) {
        throw new BadRequestException(
          `Duplicate room name "${room.name}" in the seating request — each room must have a unique name`,
        );
      }
      seenRoomNames.add(room.name);
    }

    // R64: the former seat-laying loop capped output at rows×columns but ignored
    // room.capacity. A grid or declared capacity smaller than the cohort would
    // either drop students or overfill the room with a 200 "success". Reject up
    // front so no student is left without a valid exam seat.
    const totalSeats = input.rooms.reduce(
      (sum, r) => sum + Math.min(r.capacity, r.rows * r.columns),
      0,
    );
    if (totalSeats < studentIds.length) {
      throw new BadRequestException(
        `Rooms hold ${totalSeats} usable seats but ${studentIds.length} students need a seat — add rooms or increase capacity/grid size`,
      );
    }

    const seatingPlan = buildExamSeatingPlan(
      input.exam_timetable_entry_id,
      entry.tenant_id,
      studentIds,
      input.rooms,
    );

    // R27-02: regenerate must REPLACE, not append. exam_seating carries two
    // unique constraints (@@unique([exam_timetable_entry_id, student_id]) and
    // @@unique([exam_timetable_entry_id, room, seat_number])), so a bare
    // createMany on any re-generate (roster/room change) re-inserts the same
    // pairs and throws an unhandled P2002 -> 500, leaving the plan effectively
    // immutable after first generation. Clear the existing rows for this entry
    // (tenant-scoped) and re-insert inside one $transaction so the operation is
    // idempotent and atomic.
    await this.prisma.$transaction(async (tx) => {
      await tx.exam_seating.deleteMany({
        where: {
          exam_timetable_entry_id: input.exam_timetable_entry_id,
          tenant_id: entry.tenant_id,
          exam_timetable_entries: examEntryScopeWhere(scope),
        },
      });
      await tx.exam_seating.createMany({ data: seatingPlan });
    });
    return this.getSeating(
      input.exam_timetable_entry_id,
      entry.tenant_id,
      scope,
    );
  }

  getStudentSeating(
    studentId: string,
    examSessionId: string | undefined,
    tenantId: string,
    scope: ActorOrganizationScope,
    learnerOnly = false,
  ) {
    return fetchStudentSeating(
      this.prisma,
      studentId,
      examSessionId,
      tenantId,
      scope,
      learnerOnly,
    );
  }
}
