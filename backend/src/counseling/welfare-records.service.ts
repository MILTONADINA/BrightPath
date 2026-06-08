import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateWelfareRecordDto,
  WelfareStatus,
} from './dto/create-welfare-record.dto';
import { UpdateWelfareRecordDto } from './dto/update-welfare-record.dto';
import {
  WelfareRow,
  fetchStudentNames,
  toWelfareResponse,
  assertStudentInTenant,
} from './counseling.helpers';

/**
 * Student welfare cases — tenant-scoped on top of RLS. `reported_by` /
 * `resolved_by` are free-text labels from the portal form; authoritative
 * provenance is the audit log. Student identity is joined per query.
 */
@Injectable()
export class WelfareRecordsService {
  constructor(private readonly prisma: PrismaService) {}

  private async withStudents(tenantId: string, rows: WelfareRow[]) {
    const map = await fetchStudentNames(
      this.prisma,
      tenantId,
      rows.map((r) => r.student_id),
    );
    return rows.map((r) => toWelfareResponse(r, map.get(r.student_id) ?? null));
  }

  private async withStudent(row: WelfareRow) {
    const map = await fetchStudentNames(this.prisma, row.tenant_id, [
      row.student_id,
    ]);
    return toWelfareResponse(row, map.get(row.student_id) ?? null);
  }

  async create(tenantId: string, dto: CreateWelfareRecordDto) {
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    const row = await this.prisma.welfare_records.create({
      data: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        category: dto.category,
        severity: dto.severity,
        description: dto.description ?? '',
        status: 'open',
        reported_by: dto.reported_by ?? null,
      },
    });
    return this.withStudent(row);
  }

  async findAll(tenantId: string, studentId?: string) {
    const where: Prisma.welfare_recordsWhereInput = { tenant_id: tenantId };
    if (studentId) where.student_id = studentId;
    const rows = await this.prisma.welfare_records.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return this.withStudents(tenantId, rows);
  }

  async updateStatus(
    tenantId: string,
    id: string,
    dto: UpdateWelfareRecordDto,
  ) {
    await this.ensureExists(tenantId, id);
    const resolved = dto.status === WelfareStatus.RESOLVED;
    const row = await this.prisma.welfare_records.update({
      where: { id },
      data: {
        status: dto.status,
        resolved_at: resolved ? new Date() : null,
        resolved_by: resolved ? (dto.resolved_by ?? null) : null,
        updated_at: new Date(),
      },
    });
    return this.withStudent(row);
  }

  private async ensureExists(tenantId: string, id: string) {
    const found = await this.prisma.welfare_records.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Welfare record ${id} not found`);
  }
}
