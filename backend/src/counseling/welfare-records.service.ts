import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  CreateWelfareRecordDto,
  WelfareStatus,
} from './dto/create-welfare-record.dto';
import { UpdateWelfareRecordDto } from './dto/update-welfare-record.dto';
import {
  WelfareRow,
  fetchStudentNames,
  toWelfareResponse,
} from './counseling.helpers';
import { assertCounselingStudentInScope } from './counseling-organization-scope.helper';
import { loadScopedWelfarePage } from './welfare-records-page.helper';
import type { WelfareRecordsQueryDto } from './dto/welfare-records-query.dto';

/**
 * Student welfare cases — tenant + route-authorizing school scoped. `reported_by` /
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

  async create(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: CreateWelfareRecordDto,
  ) {
    await assertCounselingStudentInScope(
      this.prisma,
      tenantId,
      dto.student_id,
      actorScope,
    );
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

  async findAll(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    query: WelfareRecordsQueryDto,
  ) {
    const page = await loadScopedWelfarePage(
      this.prisma,
      tenantId,
      actorScope,
      query,
    );
    return {
      data: await this.withStudents(tenantId, page.rows),
      meta: {
        total: page.total,
        limit: page.limit,
        hasMore: page.hasMore,
        nextCursor: page.nextCursor,
      },
    };
  }

  async updateStatus(
    tenantId: string,
    id: string,
    dto: UpdateWelfareRecordDto,
  ) {
    await this.ensureExists(tenantId, id);
    const resolved = dto.status === WelfareStatus.RESOLVED;
    const row = await this.prisma.welfare_records.update({
      where: { id, tenant_id: tenantId },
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
