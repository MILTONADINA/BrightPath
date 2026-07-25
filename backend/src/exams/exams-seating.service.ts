import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  async getSeating(entryId: string, tenantId: string) {
    return this.prisma.exam_seating.findMany({
      where: { exam_timetable_entry_id: entryId, tenant_id: tenantId },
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
    tenantId?: string,
  ) {
    // Fail closed: the caller tenant must be supplied. Without it we cannot
    // scope the entry/student lookups, so refuse rather than fall back to the
    // (foreign) entry's tenant_id — the original cross-tenant write+read hole.
    if (!tenantId) throw new NotFoundException('Entry not found');

    // Scope the timetable entry to the caller's tenant. Using findFirst with a
    // tenant_id filter prevents deriving tenant from a foreign entry id; a miss
    // 404s without leaking whether the id exists in another tenant.
    const entry = await this.prisma.exam_timetable_entries.findFirst({
      where: { id: input.exam_timetable_entry_id, tenant_id: tenantId },
    });
    if (!entry) throw new NotFoundException('Entry not found');

    // Only seat students that belong to the caller's tenant — never write rows
    // referencing another tenant's students supplied in the request body.
    const ownStudents = await this.prisma.students.findMany({
      where: {
        id: { in: input.student_ids },
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
      // Bounded by construction: the `in` set is the request's student_ids, so
      // the result can never exceed it. Explicit take satisfies the
      // unbounded-findMany CI guard.
      take: input.student_ids.length,
    });
    const allowedStudentIds = new Set(ownStudents.map((s) => s.id));
    // Dedupe first (preserve first-seen order): a repeated student_id would
    // otherwise create two seatingPlan rows sharing (exam_timetable_entry_id,
    // student_id) and violate the @@unique constraint → unhandled P2002 → 500.
    const studentIds = [...new Set(input.student_ids)].filter((id) =>
      allowedStudentIds.has(id),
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

    // R64: the seat-laying loop below caps output at the rows×columns grid and
    // silently breaks when seats run out (room.capacity is never consulted). A
    // grid smaller than the cohort would drop the overflow students with a 200
    // "success". Reject up front so no student is left without an exam seat.
    const totalSeats = input.rooms.reduce(
      (sum, r) => sum + r.rows * r.columns,
      0,
    );
    if (totalSeats < studentIds.length) {
      throw new BadRequestException(
        `Seating grid holds ${totalSeats} seats but ${studentIds.length} students need a seat — add rooms, rows, or columns`,
      );
    }

    const seatingPlan: Array<{
      exam_timetable_entry_id: string;
      student_id: string;
      tenant_id: string;
      room: string;
      seat_number: string;
      row_number: number;
      column_number: number;
    }> = [];
    let studentIndex = 0;

    for (const room of input.rooms) {
      let seatNumber = 1;
      for (let row = 1; row <= room.rows; row++) {
        for (let col = 1; col <= room.columns; col++) {
          if (studentIndex >= studentIds.length) break;
          seatingPlan.push({
            exam_timetable_entry_id: input.exam_timetable_entry_id,
            student_id: studentIds[studentIndex],
            tenant_id: entry.tenant_id,
            room: room.name,
            seat_number: seatNumber.toString(),
            row_number: row,
            column_number: col,
          });
          seatNumber++;
          studentIndex++;
        }
        if (studentIndex >= studentIds.length) break;
      }
      if (studentIndex >= studentIds.length) break;
    }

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
        },
      });
      await tx.exam_seating.createMany({ data: seatingPlan });
    });
    return this.getSeating(input.exam_timetable_entry_id, entry.tenant_id);
  }

  async getStudentSeating(
    studentId: string,
    examSessionId: string | undefined,
    tenantId: string,
  ) {
    return this.prisma.exam_seating.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        exam_timetable_entries: { exam_session_id: examSessionId },
      },
      // R79: when examSessionId is omitted Prisma drops the relation filter, so
      // this spans every session the student has ever sat — a multi-year cohort
      // can exceed 100 rows. Bound it at the same plan cap and order newest
      // first (idx_exam_seating_created_at) so any truncation drops the oldest
      // sittings rather than an arbitrary page of the current one.
      take: MAX_SEATING_ROWS,
      orderBy: { created_at: 'desc' },
      include: {
        exam_timetable_entries: {
          include: { subjects: true, exam_sessions: true },
        },
      },
    });
  }
}
