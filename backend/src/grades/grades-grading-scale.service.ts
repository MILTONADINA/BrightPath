import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface GradeScaleBand {
  grade: string;
  min_score: number;
  max_score: number;
  points: number;
  description: string | null;
  is_active: boolean;
}

export interface SingleGradeScaleInput {
  grade: string;
  min_score: number;
  max_score: number;
  points: number;
  description?: string | null;
  is_active?: boolean;
}

/**
 * GradesGradingScaleService — read + single-band upsert for the tenant letter
 * grade scale, stored in grading_systems.grade_ranges (JSON array).
 * The portal setup wizard posts one band at a time, so writes merge by grade
 * label rather than replacing the whole array.
 */
@Injectable()
export class GradesGradingScaleService {
  constructor(private readonly prisma: PrismaService) {}

  /** Return the tenant's letter-grade scale bands as an array. */
  async getScale(tenantId: string): Promise<GradeScaleBand[]> {
    const system = await this.prisma.grading_systems.findFirst({
      where: { tenant_id: tenantId, system_type: 'letter' },
      select: { grade_ranges: true },
    });
    const ranges = system?.grade_ranges;
    return Array.isArray(ranges) ? (ranges as unknown as GradeScaleBand[]) : [];
  }

  /** Upsert a single grade band into the scale, merging by grade label. */
  async upsertBand(input: SingleGradeScaleInput, tenantId: string) {
    const existing = await this.getScale(tenantId);
    const band: GradeScaleBand = {
      grade: input.grade,
      min_score: input.min_score,
      max_score: input.max_score,
      points: input.points,
      description: input.description ?? null,
      is_active: input.is_active ?? true,
    };

    const merged = existing.filter((b) => b.grade !== band.grade);
    merged.push(band);
    merged.sort((a, b) => b.min_score - a.min_score);

    await this.prisma.grading_systems.upsert({
      where: {
        tenant_id_system_type: { tenant_id: tenantId, system_type: 'letter' },
      },
      update: {
        grade_ranges: merged as unknown as Prisma.InputJsonValue,
        is_active: true,
        is_default: true,
      },
      create: {
        tenant_id: tenantId,
        system_type: 'letter',
        is_active: true,
        is_default: true,
        grade_ranges: merged as unknown as Prisma.InputJsonValue,
      },
    });

    return { success: true, band };
  }
}
