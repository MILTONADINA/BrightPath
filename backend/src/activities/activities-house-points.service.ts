import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
  ACTIVITIES_HOUSE_READ_ROLES,
} from './activities-house-policy.roles';
import { housePointsYearWhere } from './activities-house-year.helper';
import {
  assertHouseScope,
  assertHouseStudentScope,
  resolveHouseScope,
} from './activities-house-scope.helper';

@Injectable()
export class ActivitiesHousePointsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Tenant guard for house-points writes. house_id arrives from the URL path
   * param and student_id from the request body; Prisma bypasses RLS, so each FK
   * only needs the row to exist in SOME tenant. Without this check a tenant-A
   * caller could award/deduct points against a tenant-B house_id + tenant-B
   * student_id — the row would be stamped tenant_id=A but reference foreign
   * rows, both poisoning tenant-A data and leaking the tenant-B student's full
   * PII later via getHousePointsHistory's include:{ students:true } join.
   * Confirm every referenced id belongs to the caller's tenant (404 on miss)
   * before the write, mirroring the sibling assignStudentToHouse (R7) FK guard.
   */
  private async assertHousePointsRefsInTenant(
    data: Prisma.house_pointsUncheckedCreateInput,
  ) {
    if (data.student_id) {
      await assertHouseStudentScope(
        this.prisma,
        data.tenant_id,
        data.awarded_by,
        data.house_id,
        data.student_id,
        ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
      );
    } else {
      await assertHouseScope(
        this.prisma,
        data.tenant_id,
        data.awarded_by,
        data.house_id,
        ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
      );
    }
  }

  /**
   * Migration-free idempotency guard. house_points carries no @@unique, so a
   * double-click or an HTTP retry replaying the same award would insert a second
   * identical ledger row and getHousePointsLeaderboard (groupBy _sum.points)
   * would double-count it. Collapse only the exact-duplicate replay: same
   * tenant_id + house_id + student_id + points + reason + category + awarded_by
   * created within a short window (3s) of now. A deliberate re-award seconds
   * later (different reason, or outside the window) is NOT collapsed.
   */
  private async findRecentDuplicate(
    client: Pick<Prisma.TransactionClient, 'house_points'>,
    data: Prisma.house_pointsUncheckedCreateInput,
    points: number,
  ) {
    const windowStart = new Date(Date.now() - 3000);
    return client.house_points.findFirst({
      where: {
        tenant_id: data.tenant_id,
        house_id: data.house_id,
        student_id: data.student_id ?? null,
        points,
        reason: data.reason,
        category: data.category ?? null,
        awarded_by: data.awarded_by,
        created_at: { gte: windowStart },
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async awardHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    await this.assertHousePointsRefsInTenant(data);
    return this.writePointsOnce(data, data.points);
  }

  async deductHousePoints(data: Prisma.house_pointsUncheckedCreateInput) {
    await this.assertHousePointsRefsInTenant(data);
    return this.writePointsOnce(data, -data.points);
  }

  private writePointsOnce(
    data: Prisma.house_pointsUncheckedCreateInput,
    points: number,
  ) {
    const key = [
      data.tenant_id,
      data.house_id,
      data.student_id ?? null,
      points,
      data.reason,
      data.category ?? null,
      data.awarded_by,
    ];
    return withNaturalKeyLock(this.prisma, 'house-points', key, async (tx) => {
      const existing = await this.findRecentDuplicate(tx, data, points);
      if (existing) return existing;
      return tx.house_points.create({ data: { ...data, points } });
    });
  }

  async getHousePointsLeaderboard(
    tenantId: string,
    actorUserId: string,
    academicYearId?: string,
  ) {
    const scope = await resolveHouseScope(
      this.prisma,
      tenantId,
      actorUserId,
      ACTIVITIES_HOUSE_READ_ROLES,
    );
    const houseScope = scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } };
    const where: Prisma.house_pointsWhereInput = {
      tenant_id: tenantId,
      ...(scope.tenantWide ? {} : { houses: houseScope }),
      ...(await housePointsYearWhere(this.prisma, tenantId, academicYearId)),
    };

    const points = await this.prisma.house_points.groupBy({
      by: ['house_id'],
      where,
      _sum: { points: true },
    });

    const houses: Awaited<ReturnType<PrismaService['houses']['findMany']>> = [];
    let houseCursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: Awaited<ReturnType<PrismaService['houses']['findMany']>> =
        await this.prisma.houses.findMany({
          // INV-TRUTH-004: points are joined and sorted after this read, so a
          // full house page is not a complete leaderboard candidate set.
          where: { tenant_id: tenantId, ...houseScope },
          orderBy: { id: 'asc' },
          take: 100,
          ...createdAtCursorArgs(houseCursor),
        });
      assertMaterializationWithinLimit(
        houses.length,
        page.length,
        'house-points leaderboard',
      );
      houses.push(...page);
      if (page.length < 100) break;
      houseCursor = { id: page[page.length - 1].id };
    }

    const leaderboard = houses.map((house) => ({
      house,
      totalPoints:
        points.find((p) => p.house_id === house.id)?._sum.points ?? 0,
    }));

    return leaderboard.sort(
      (a, b) => (b.totalPoints ?? 0) - (a.totalPoints ?? 0),
    );
  }

  async getHousePointsHistory(
    houseId: string,
    tenantId: string,
    actorUserId: string,
  ) {
    await assertHouseScope(
      this.prisma,
      tenantId,
      actorUserId,
      houseId,
      ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
    );
    // PII clamp: the points-history feed renders only the student name/admission
    // — NEVER project date_of_birth / national_id / guardian_* / address.
    return this.prisma.house_points.findMany({
      where: { house_id: houseId, tenant_id: tenantId },
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
      orderBy: { awarded_date: 'desc' },
      take: 50,
    });
  }
}
