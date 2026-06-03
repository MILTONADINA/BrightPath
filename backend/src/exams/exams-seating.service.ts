import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ExamsSeatingService {
  constructor(private prisma: PrismaService) {}

  async getSeating(entryId: string, tenantId: string) {
    return this.prisma.exam_seating.findMany({
      where: { exam_timetable_entry_id: entryId, tenant_id: tenantId },
      take: 100,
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

  async generateSeating(input: {
    exam_timetable_entry_id: string;
    student_ids: string[];
    rooms: Array<{
      name: string;
      capacity: number;
      rows: number;
      columns: number;
    }>;
  }) {
    const entry = await this.prisma.exam_timetable_entries.findUnique({
      where: { id: input.exam_timetable_entry_id },
    });
    if (!entry) throw new BadRequestException('Entry not found');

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
          if (studentIndex >= input.student_ids.length) break;
          seatingPlan.push({
            exam_timetable_entry_id: input.exam_timetable_entry_id,
            student_id: input.student_ids[studentIndex],
            tenant_id: entry.tenant_id,
            room: room.name,
            seat_number: seatNumber.toString(),
            row_number: row,
            column_number: col,
          });
          seatNumber++;
          studentIndex++;
        }
        if (studentIndex >= input.student_ids.length) break;
      }
      if (studentIndex >= input.student_ids.length) break;
    }

    await this.prisma.exam_seating.createMany({ data: seatingPlan });
    return this.getSeating(input.exam_timetable_entry_id, entry.tenant_id);
  }

  async getStudentSeating(
    studentId: string,
    examSessionId: string,
    tenantId: string,
  ) {
    return this.prisma.exam_seating.findMany({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
        exam_timetable_entries: { exam_session_id: examSessionId },
      },
      take: 100,
      include: {
        exam_timetable_entries: {
          include: { subjects: true, exam_sessions: true },
        },
      },
    });
  }
}
