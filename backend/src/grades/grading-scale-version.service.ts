import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  ActivateGradingScaleDto,
  GradingScaleBandQueryDto,
} from './dto/grading-scale-version.dto';
import {
  bandForInput,
  MAX_SCALE_GRID_POINTS,
  roundForBanding,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';
import {
  canonicalJson,
  requireActivatable,
  toSpec,
  toUnprocessable,
} from './grading-scale-version.helper';

/**
 * FR-003 / US-90.2 / FR-005: activates an immutable grading scale version and
 * answers band lookups under the version in force. Activation is refused (422,
 * coded) for a gap or overlap; no scale is ever inferred when none is configured.
 */
@Injectable()
export class GradingScaleVersionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async activateVersion(
    tenantId: string,
    userId: string,
    dto: ActivateGradingScaleDto,
  ) {
    const spec = toSpec(dto);
    const replay = await this.prisma.grading_scale_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return assertSameSpec(replay, spec);
    requireActivatable(spec);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.grading_scale_versions.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        const versionNo = (latest?.version_no ?? 0) + 1;
        const row = await tx.grading_scale_versions.create({
          data: {
            tenant_id: tenantId,
            version_no: versionNo,
            intent_id: dto.intent_id,
            spec: spec as unknown as Prisma.InputJsonObject,
            created_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'GradingScaleVersion',
            resourceId: row.id,
            changes: {
              version_no: versionNo,
              input_unit: spec.input_unit,
              band_count: spec.bands.length,
              grid_limit: MAX_SCALE_GRID_POINTS,
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'A concurrent grading scale activation won the version',
      );
    }
  }

  /** The scale version in force. 422 GRADING.SCALE.NOT_CONFIGURED when none. */
  async currentVersion(tenantId: string) {
    const row = await this.prisma.grading_scale_versions.findFirst({
      where: { tenant_id: tenantId },
      orderBy: { version_no: 'desc' },
    });
    if (!row) {
      throw new UnprocessableEntityException({
        code: 'GRADING.SCALE.NOT_CONFIGURED',
        message: 'No grading scale is configured for this school',
      });
    }
    return { ...row, spec: row.spec as unknown as GradingScaleSpec };
  }

  /**
   * FR-005 band lookup: the unit must equal the scale unit; the value is rounded
   * only by the declared stage. Refused (422) when no band or two bands cover it.
   */
  async bandFor(tenantId: string, query: GradingScaleBandQueryDto) {
    const current = await this.currentVersion(tenantId);
    try {
      const band = bandForInput(current.spec, {
        value: query.value,
        unit: query.unit,
      });
      return {
        version_no: current.version_no,
        rounded_value: roundForBanding(
          current.spec,
          new Prisma.Decimal(query.value),
        ).toFixed(),
        band,
      };
    } catch (error) {
      throw toUnprocessable(error);
    }
  }
}

/** Maps a helper refusal to a coded 422 that names the first failing input. */

function assertSameSpec<T extends { spec: Prisma.JsonValue }>(
  replay: T,
  spec: GradingScaleSpec,
): T {
  // jsonb does not keep key order, so compare a key-sorted canonical form.
  if (canonicalJson(replay.spec) !== canonicalJson(spec)) {
    throw new ConflictException(
      'This intent_id was already used for a different grading scale',
    );
  }
  return replay;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
