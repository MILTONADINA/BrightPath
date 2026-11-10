import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ResultMappingDto } from './dto/result-mapping.dto';
import { GradingScaleVersionService } from './grading-scale-version.service';
import { bandForInput } from './grading-scale-intervals.helper';
import { toUnprocessable } from './grading-scale-version.helper';

/** The only input unit a grade result can be mapped in; the server derives it. */
const SOURCE_UNIT = 'percent';

/**
 * FR-005 / FR-006 (BP-BLUEPRINT-0581-001): maps one verified grade result to a label
 * and exact points under the grading scale version in force. The input is derived
 * from the stored marks; the client supplies no value. A mapping is appended, never
 * updated; a correction (changed marks or scale) appends a version that supersedes
 * the previous one. The grades row is never written.
 */
@Injectable()
export class ResultMappingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scales: GradingScaleVersionService,
  ) {}

  async mapResult(
    tenantId: string,
    userId: string,
    gradeId: string,
    dto: ResultMappingDto,
  ) {
    const replay = await this.prisma.result_mappings.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.grade_id !== gradeId) {
        throw new ConflictException(
          'This intent_id was already used for a different result',
        );
      }
      return replay;
    }
    const grade = await this.verifiedGrade(tenantId, gradeId);
    const scale = await this.scales.currentVersion(tenantId);
    if (
      dto.expected_scale_version_id &&
      dto.expected_scale_version_id !== scale.id
    ) {
      throw new ConflictException({
        code: 'GRADING.SCALE.STALE',
        message: 'The grading scale in force is not the one expected',
        scale_version_id: scale.id,
      });
    }
    const source = new Prisma.Decimal(grade.marks_obtained)
      .mul(100)
      .div(grade.max_marks);
    const band = toBand(scale.spec, source);
    const rounding = scale.spec.rounding ?? null;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.result_mappings.findFirst({
          where: { tenant_id: tenantId, grade_id: gradeId },
          orderBy: { version_no: 'desc' },
        });
        if (
          latest &&
          latest.scale_version_id === scale.id &&
          latest.source_marks.equals(grade.marks_obtained) &&
          latest.source_max_marks === grade.max_marks &&
          latest.source_percent.equals(source)
        ) {
          return latest;
        }
        const row = await tx.result_mappings.create({
          data: {
            tenant_id: tenantId,
            grade_id: gradeId,
            version_no: (latest?.version_no ?? 0) + 1,
            intent_id: dto.intent_id,
            scale_version_id: scale.id,
            source_marks: grade.marks_obtained,
            source_max_marks: grade.max_marks,
            source_percent: source,
            unit: SOURCE_UNIT,
            label: band.label,
            points: new Prisma.Decimal(band.points),
            rounding_applied: rounding
              ? (rounding as unknown as Prisma.InputJsonObject)
              : Prisma.JsonNull,
            supersedes: latest?.id ?? null,
            created_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'ResultMapping',
            resourceId: row.id,
            changes: {
              version_no: row.version_no,
              scale_version_id: scale.id,
              supersedes: row.supersedes,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'A concurrent mapping of this result won the version',
      );
    }
  }

  /** Mapping history for one result, newest first, at most 100 per page. */
  listMappings(tenantId: string, gradeId: string) {
    return this.prisma.result_mappings.findMany({
      where: { tenant_id: tenantId, grade_id: gradeId },
      orderBy: { version_no: 'desc' },
      take: 100,
    });
  }

  /** Only a verified, live result can be mapped; anything else is refused. */
  private async verifiedGrade(tenantId: string, gradeId: string) {
    const grade = await this.prisma.grades.findFirst({
      where: {
        id: gradeId,
        tenant_id: tenantId,
        deleted_at: null,
        withdrawn_at: null,
      },
      select: {
        marks_obtained: true,
        max_marks: true,
        verified_at: true,
      },
    });
    if (!grade) throw new NotFoundException('Result not found');
    if (!grade.verified_at) {
      throw new UnprocessableEntityException({
        code: 'GRADING.RESULT.NOT_PUBLISHED',
        message: 'Only a verified result can be mapped',
      });
    }
    return grade;
  }
}

function toBand(
  spec: Parameters<typeof bandForInput>[0],
  source: Prisma.Decimal,
) {
  try {
    return bandForInput(spec, { value: source.toFixed(), unit: SOURCE_UNIT });
  } catch (error) {
    throw toUnprocessable(error);
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
