import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateClinicVisitDto, ClinicVisitQueryDto } from './dto/clinic.dto';

/**
 * Clinic visits service — the school nurse's point-of-care log.
 *
 * tenant_id and attended_by are ALWAYS resolved from the JWT (profiles), never
 * trusted from the body. The student must belong to the caller's tenant
 * (cross-tenant injection guard). Creates are idempotent on a client-supplied
 * id so an offline submission replays without duplicating.
 */
@Injectable()
export class ClinicService {
  constructor(private readonly prisma: PrismaService) {}

  private async getUserTenant(userId: string): Promise<string> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }
    return user.tenant_id;
  }

  private async assertStudentInTenant(
    studentId: string,
    tenantId: string,
  ): Promise<void> {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!student) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'Student not found in your tenant',
        { studentId },
      );
    }
  }

  async create(data: CreateClinicVisitDto, userId: string) {
    const tenantId = await this.getUserTenant(userId);
    await this.assertStudentInTenant(data.student_id, tenantId);

    const payload = {
      student_id: data.student_id,
      complaint: data.complaint,
      diagnosis: data.diagnosis ?? null,
      treatment: data.treatment ?? null,
      prescription: data.prescription ?? null,
      temperature: data.temperature ?? null,
      blood_pressure: data.blood_pressure ?? null,
      weight: data.weight ?? null,
      referred_to: data.referred_to ?? null,
      return_to_class: data.return_to_class ?? true,
      notes: data.notes ?? null,
      status: data.status ?? 'observation',
      attended_by: userId,
    };

    if (data.id) {
      // Idempotent offline replay: upsert on the client-supplied id, scoped to
      // the tenant on update so a guessed id can't overwrite another tenant.
      const existing = await this.prisma.clinic_visits.findFirst({
        where: { id: data.id, tenant_id: tenantId },
        select: { id: true },
      });
      if (existing) {
        return this.prisma.clinic_visits.update({
          where: { id: data.id },
          data: { ...payload, updated_at: new Date() },
        });
      }
      return this.prisma.clinic_visits.create({
        data: { id: data.id, tenant_id: tenantId, ...payload },
      });
    }

    return this.prisma.clinic_visits.create({
      data: { tenant_id: tenantId, ...payload },
    });
  }

  async list(userId: string, query: ClinicVisitQueryDto) {
    const tenantId = await this.getUserTenant(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const where = {
      tenant_id: tenantId,
      ...(query.student_id ? { student_id: query.student_id } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.clinic_visits.findMany({
        where,
        orderBy: [{ visit_date: 'desc' }, { visit_time: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.clinic_visits.count({ where }),
    ]);
    return { data, meta: { total, page, limit } };
  }

  async today(userId: string) {
    const tenantId = await this.getUserTenant(userId);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return this.prisma.clinic_visits.findMany({
      where: { tenant_id: tenantId, visit_date: { gte: start } },
      orderBy: { visit_time: 'desc' },
      take: 200,
    });
  }

  async findOne(id: string, userId: string) {
    const tenantId = await this.getUserTenant(userId);
    const visit = await this.prisma.clinic_visits.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!visit) {
      throw new NotFoundException('Clinic visit not found');
    }
    return visit;
  }
}
