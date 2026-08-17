import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { Prisma } from '@prisma/client';
import { assertProgramInTenant } from './tvet-program-fk-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  readTvetCursor,
  tvetCursorPage,
  tvetPageLimit,
  TvetPageQuery,
} from './tvet-catalog-pagination.helper';

@Injectable()
export class TvetCompetencyService {
  constructor(private prisma: PrismaService) {}

  async createCompetencyUnit(
    data: Prisma.competency_unitsUncheckedCreateInput,
  ) {
    // R19-01: `program_id` is a client-supplied FK. The DB role bypasses RLS,
    // so the FK only requires the program to exist in SOME tenant — without
    // this guard a tenant-A caller could plant a tenant-B program_id and then
    // leak that program's full record via the `include: { programs: true }`
    // reads below. Validate it belongs to the caller's tenant first (404 on
    // a missing/foreign id).
    await assertProgramInTenant(this.prisma, data.tenant_id, data.program_id);
    return this.prisma.competency_units.create({ data });
  }

  async findAllCompetencyUnits(
    tenantId: string,
    filters?: {
      programId?: string;
      level?: string;
      search?: string;
    } & TvetPageQuery,
  ) {
    const limit = tvetPageLimit(filters);
    const where: Prisma.competency_unitsWhereInput = { tenant_id: tenantId };
    if (filters?.programId) where.program_id = filters.programId;
    if (filters?.level) {
      const lvl = Number.parseInt(filters.level, 10);
      if (Number.isFinite(lvl)) where.level = lvl;
    }
    if (filters?.search) {
      where.OR = [
        { unit_title: { contains: filters.search, mode: 'insensitive' } },
        { unit_code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const cursor = readTvetCursor(filters?.after, 'units');
    if (cursor) {
      where.AND = [{ OR: [
        { level: { gt: cursor.level } },
        { level: cursor.level, unit_code: { gt: cursor.unitCode } },
        { level: cursor.level, unit_code: cursor.unitCode, id: { gt: cursor.id } },
      ] }]; // prettier-ignore
    }
    const rows = await this.prisma.competency_units.findMany({
      where,
      include: { programs: true },
      orderBy: [{ level: 'asc' }, { unit_code: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    return tvetCursorPage(rows, limit, 'units', (row) => ({
      level: row.level,
      unitCode: row.unit_code,
      id: row.id,
    }));
  }

  async findCompetencyUnitById(id: string, tenantId: string) {
    const unit = await this.prisma.competency_units.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        programs: true,
        competency_assessments: {
          include: { students: { select: STUDENT_IDENTITY_SELECT } },
          orderBy: { assessment_date: 'desc' },
        },
      },
    });
    if (!unit) throw new NotFoundException('Competency unit not found');
    return unit;
  }

  async updateCompetencyUnit(
    id: string,
    tenantId: string,
    data: Prisma.competency_unitsUncheckedUpdateInput,
  ) {
    await this.findCompetencyUnitById(id, tenantId);
    // R75-01: `program_id` is a client-supplied, mutable FK on this PATCH. The
    // unit's own tenant is validated above, but re-pointing `program_id` is not
    // — and the DB role bypasses RLS, so without this guard a tenant-A caller
    // could re-point a unit it owns at a tenant-B program_id and leak that
    // program's full record via the `include: { programs: true }` reads above.
    // Mirror the create path: validate any provided program_id in-tenant first.
    if (typeof data.program_id === 'string') {
      await assertProgramInTenant(this.prisma, tenantId, data.program_id);
    }
    return this.prisma.competency_units.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async deleteCompetencyUnit(id: string, tenantId: string) {
    await this.findCompetencyUnitById(id, tenantId);
    // R28-sib: competency_assessments.unit_id is onDelete: Cascade and
    // competency_assessments has no deleted_at — it carries real student
    // results (theory_result, practical_result, overall_result, assessor).
    // A bare deleteMany on the unit would permanently hard-wipe every student's
    // competency assessment for it, so block the delete when any exist.
    // NOT justified by RESTRICT: 20260816120000_w006 flips this FK to Restrict
    // but is NOT APPLIED (ledger stops at 20260726140338), so pg_constraint
    // still reports ON DELETE CASCADE. An assessment committed between the count
    // and the delete is hard-wiped — with its theory/practical/overall results —
    // and the P2003 fallback never fires because the cascade succeeds.
    return deleteParentWithLockedGuard(
      this.prisma,
      'competency_units',
      id,
      tenantId,
      () => new NotFoundException('Competency unit not found'),
      async (tx) => {
        const assessments = await tx.competency_assessments.count({
          where: { unit_id: id, tenant_id: tenantId },
        });
        if (assessments > 0) {
          throw new ConflictException(
            `Cannot delete competency unit: ${assessments} student assessment(s) reference it. Remove those first.`,
          );
        }
        try {
          return await tx.competency_units.deleteMany({
            where: { id, tenant_id: tenantId },
          });
        } catch (error) {
          if ((error as { code?: string })?.code === 'P2003') {
            throw new ConflictException(
              'Cannot delete competency unit: a student assessment now references it.',
            );
          }
          throw error;
        }
      },
    );
  }
}
