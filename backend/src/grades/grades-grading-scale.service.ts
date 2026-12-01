import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { GradeRange, loadGradeRanges } from './grades-scale.helper';
import { effectiveScaleSchool } from './grades-effective-scale-school.helper';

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

  /**
   * The bands the server ACTUALLY stamps letters with, for one school
   * (CTO-GRADE-SCALE-SCOPE-002: `organizationId` is the record's school, or
   * null for tenant-wide systems only).
   *
   * getScale() reads the `system_type: 'letter'` row; every letter the backend
   * writes comes from loadGradeRanges(), which reads the `is_active +
   * is_default` row (falling back to any active one). On a tenant where those
   * are different rows the two answers disagree, so a client that lettered an
   * average from getScale() could contradict the letter stored on the very
   * grades it was averaging. Clients that need to letter an aggregate read
   * THIS, so there is one ladder on the screen.
   *
   * Read-only and JWT-tenant-scoped: it publishes the school's own band table,
   * which already appears on every report card, so learners and guardians may
   * read it.
   */
  async getEffectiveScale(
    tenantId: string,
    organizationId: string | null,
  ): Promise<GradeScaleBand[]> {
    const ranges = await loadGradeRanges(this.prisma, tenantId, organizationId);
    if (!ranges?.length) return [];
    return ranges.map((r: GradeRange) => ({
      grade: r.letter ?? r.grade ?? '',
      min_score: r.minScore ?? r.min_score ?? 0,
      max_score: r.maxScore ?? r.max_score ?? 100,
      points: r.points ?? r.grade_points ?? 0,
      description: null,
      // Absent means active: bands persisted before the flag existed must not
      // silently vanish from the ladder.
      is_active:
        (r as { is_active?: boolean }).is_active === false ? false : true,
    }));
  }

  /** The school the effective ladder is read for (see effectiveScaleSchool). */
  resolveEffectiveScaleSchool(
    tenantId: string,
    req: RoleScopedRequest,
    studentId?: string,
  ): Promise<string | null> {
    return effectiveScaleSchool(this.prisma, tenantId, req, studentId);
  }

  /** Upsert a single grade band into the scale, merging by grade label. */
  async upsertBand(input: SingleGradeScaleInput, tenantId: string) {
    const band: GradeScaleBand = {
      grade: input.grade,
      min_score: input.min_score,
      max_score: input.max_score,
      points: input.points,
      description: input.description ?? null,
      is_active: input.is_active ?? true,
    };

    // Existing row: recompute grade_ranges entirely in SQL (drop any band with
    // the same grade label, append the incoming band, re-sort by min_score
    // desc) in ONE atomic UPDATE. This closes the read-modify-write window that
    // let concurrent per-band submissions silently clobber each other's bands.
    const affected = await this.atomicMergeBand(tenantId, band);
    if (affected > 0) return { success: true, band };

    // No row yet — first write for this tenant. If a concurrent writer wins the
    // create race (@@unique[tenant_id, system_type] → P2002), fall back to the
    // same atomic merge so their bands survive too.
    try {
      await this.prisma.grading_systems.create({
        data: {
          tenant_id: tenantId,
          system_type: 'letter',
          is_active: true,
          is_default: true,
          grade_ranges: [band] as unknown as Prisma.InputJsonValue,
        },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        await this.atomicMergeBand(tenantId, band);
      } else {
        throw err;
      }
    }

    return { success: true, band };
  }

  /**
   * Atomic single-statement merge of one band into grading_systems.grade_ranges
   * for the tenant's `letter` row. All inputs are bound (no interpolation).
   * Returns the number of rows updated (0 when the tenant has no scale yet).
   */
  private atomicMergeBand(
    tenantId: string,
    band: GradeScaleBand,
  ): Promise<number> {
    const bandJson = JSON.stringify(band);
    return this.prisma.$executeRaw(Prisma.sql`
      UPDATE grading_systems
      SET grade_ranges = (
            SELECT COALESCE(
              jsonb_agg(e ORDER BY (e->>'min_score')::numeric DESC),
              '[]'::jsonb
            )
            FROM (
              SELECT x AS e
              FROM jsonb_array_elements(COALESCE(grade_ranges, '[]'::jsonb)) x
              WHERE x->>'grade' <> ${band.grade}
              UNION ALL
              SELECT ${bandJson}::jsonb
            ) merged
          ),
          is_active = true,
          is_default = true
      WHERE tenant_id = ${tenantId}::uuid
        AND system_type = 'letter'
    `);
  }
}
