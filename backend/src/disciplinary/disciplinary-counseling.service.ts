import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class DisciplinaryCounselingService {
  constructor(private prisma: PrismaService) {}

  // ========== COUNSELING ==========
  async createCounselingSession(
    data: Prisma.counseling_sessionsUncheckedCreateInput,
  ) {
    return this.prisma.counseling_sessions.create({ data });
  }

  async findCounselingSessions(
    tenantId: string,
    filters?: {
      studentId?: string;
      counselorId?: string;
      type?: string;
      fromDate?: Date;
      toDate?: Date;
    },
  ) {
    const where: Prisma.counseling_sessionsWhereInput = { tenant_id: tenantId };
    if (filters?.studentId) where.student_id = filters.studentId;
    if (filters?.counselorId) where.counselor_id = filters.counselorId;
    if (filters?.type) where.session_type = filters.type;
    if (filters?.fromDate || filters?.toDate) {
      where.session_date = {};
      if (filters?.fromDate) where.session_date.gte = filters.fromDate;
      if (filters?.toDate) where.session_date.lte = filters.toDate;
    }

    return this.prisma.counseling_sessions.findMany({
      where,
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
      orderBy: { session_date: 'desc' },
      take: 100,
    });
  }

  async updateCounselingSession(
    id: string,
    tenantId: string,
    data: Prisma.counseling_sessionsUncheckedUpdateInput,
  ) {
    const session = await this.prisma.counseling_sessions.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!session) throw new NotFoundException('Counseling session not found');
    return this.prisma.counseling_sessions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }
}
