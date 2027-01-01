import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  DIET_LIMIT_MIGRATION,
  findCurrentDietLimitGuardian,
} from './boarding-diet-limit-authority.helper';
import {
  boardingPage,
  boardingPageArgs,
} from './boarding-list-pagination.helper';
import { lockLiveBoardingStudent } from './boarding-student-lock.helper';
import { provenBeforeEffect } from './assignment-write-checks.helper';
import type {
  DeclareDietLimitDto,
  ListDietLimitsQueryDto,
} from './dto/boarding-diet-limit.dto';

/** DL-2 abuse bound: current limits one guardian holds for one learner. */
const MAX_CURRENT_PER_GUARDIAN = 10;

const LIMIT_SELECT = {
  id: true,
  organization_id: true,
  student_id: true,
  declared_by: true,
  diet_limit: true,
  created_at: true,
  withdrawn_at: true,
} as const;

type LimitRow = Prisma.boarding_diet_limitsGetPayload<{
  select: typeof LIMIT_SELECT;
}>;

function dietLimitView(row: LimitRow, actorId: string) {
  return {
    id: row.id,
    learner_id: row.student_id,
    diet_limit: row.diet_limit,
    declared_at: row.created_at,
    withdrawn_at: row.withdrawn_at,
    declared_by_me: row.declared_by === actorId,
  };
}

const learnerNotFound = () => new NotFoundException('Learner not found');
const limitNotFound = () => new NotFoundException('Diet limit not found');
const intentConflict = () =>
  new ConflictException({
    code: 'INTENT_CONFLICT',
    message: 'Intent id was used for another diet limit',
  });

const applied = <T>(run: () => Promise<T>) =>
  requireAppliedSchema('Boarding diet limits', DIET_LIMIT_MIGRATION, run);

function auditFact(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  action: 'declare' | 'withdraw',
  row: LimitRow,
) {
  // The limit text never enters the audit trail (DL-1).
  return tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: actorId,
      action: `boarding.diet_limit.${action}`,
      resource_type: 'boarding_diet_limit',
      resource_id: row.id,
      changes: {
        student_id: row.student_id,
        organization_id: row.organization_id,
      },
      status: 'success',
    },
  });
}

/** DL-1 and DL-2: one guardian declaration, under the learner row lock. */
export function declareDietLimit(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  input: DeclareDietLimitDto,
) {
  const learnerId = input.learner_id;
  return applied(() =>
    prisma
      .$transaction(async (tx) => {
        const authority = () =>
          findCurrentDietLimitGuardian(tx, tenantId, actorId, learnerId);
        // Checked before the lock, so a stranger locks nothing and cannot tell a
        // missing learner from another family's; read again under the lock.
        if (!(await authority())) throw learnerNotFound();
        await lockLiveBoardingStudent(tx, learnerId, tenantId);
        const guardian = await authority();
        if (!guardian) throw learnerNotFound();

        const replay = await tx.boarding_diet_limits.findFirst({
          where: {
            tenant_id: tenantId,
            declared_by: actorId,
            intent_id: input.intent_id,
          },
          select: LIMIT_SELECT,
        });
        if (replay) {
          if (
            replay.student_id === learnerId &&
            replay.diet_limit === input.diet_limit
          ) {
            return dietLimitView(replay, actorId);
          }
          throw intentConflict();
        }

        const current = await tx.boarding_diet_limits.findMany({
          where: {
            tenant_id: tenantId,
            organization_id: guardian.organizationId,
            student_id: learnerId,
            declared_by: actorId,
            withdrawn_at: null,
          },
          select: LIMIT_SELECT,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: MAX_CURRENT_PER_GUARDIAN,
        });
        const wanted = input.diet_limit.toLowerCase();
        const same = current.find(
          (row) => row.diet_limit.toLowerCase() === wanted,
        );
        if (same) return dietLimitView(same, actorId);
        if (current.length >= MAX_CURRENT_PER_GUARDIAN) {
          throw new UnprocessableEntityException(
            'Withdraw a current diet limit before declaring another',
          );
        }

        const row = await tx.boarding_diet_limits.create({
          data: {
            tenant_id: tenantId,
            organization_id: guardian.organizationId,
            student_id: learnerId,
            guardian_id: guardian.guardianId,
            declared_by: actorId,
            intent_id: input.intent_id,
            diet_limit: input.diet_limit,
          },
          select: LIMIT_SELECT,
        });
        await auditFact(tx, tenantId, actorId, 'declare', row);
        return dietLimitView(row, actorId);
      })
      .catch(provenBeforeEffect),
  );
}

/** DL-4: the learner's declarations to the current school, for a guardian. */
export function listDietLimits(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  query: ListDietLimitsQueryDto,
) {
  return applied(async () => {
    const guardian = await findCurrentDietLimitGuardian(
      prisma,
      tenantId,
      actorId,
      query.learner_id,
    );
    if (!guardian) throw learnerNotFound();
    const { limit, cursor, skip } = boardingPageArgs(query);
    const where = {
      tenant_id: tenantId,
      organization_id: guardian.organizationId,
      student_id: query.learner_id,
    };
    const [rows, total] = await Promise.all([
      prisma.boarding_diet_limits.findMany({
        where,
        select: LIMIT_SELECT,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
        take: limit + 1,
      }),
      prisma.boarding_diet_limits.count({ where }),
    ]);
    const page = boardingPage(rows, limit, total);
    return {
      items: page.data.map((row) => dietLimitView(row, actorId)),
      pagination: 'LIVE_KEYSET',
      total,
      next_cursor: page.meta.nextCursor,
    };
  });
}

/**
 * DL-3: the declarer withdraws; another current guardian may only once the
 * declarer is no longer one. The row is kept.
 */
export function withdrawDietLimit(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  id: string,
  intentId: string,
) {
  return applied(() =>
    prisma
      .$transaction(async (tx) => {
        const find = () =>
          tx.boarding_diet_limits.findFirst({
            where: { id, tenant_id: tenantId },
            select: LIMIT_SELECT,
          });
        const found = await find();
        if (!found) throw limitNotFound();
        const guardian = await findCurrentDietLimitGuardian(
          tx,
          tenantId,
          actorId,
          found.student_id,
        );
        if (guardian?.organizationId !== found.organization_id) {
          throw limitNotFound();
        }
        await lockLiveBoardingStudent(tx, found.student_id, tenantId);
        // The link that admitted may have ended while the lock was awaited.
        const held = await findCurrentDietLimitGuardian(
          tx,
          tenantId,
          actorId,
          found.student_id,
        );
        if (held?.organizationId !== found.organization_id) {
          throw limitNotFound();
        }
        const row = await find();
        if (!row) throw limitNotFound();
        const used = await tx.boarding_diet_limits.findFirst({
          where: {
            tenant_id: tenantId,
            withdrawn_by: actorId,
            withdraw_intent_id: intentId,
          },
          select: { id: true },
        });
        if (used && used.id !== row.id) throw intentConflict();
        if (row.withdrawn_at) return dietLimitView(row, actorId);
        if (
          row.declared_by !== actorId &&
          (await findCurrentDietLimitGuardian(
            tx,
            tenantId,
            row.declared_by,
            row.student_id,
          ))
        ) {
          throw new ForbiddenException(
            'Only the guardian who declared this limit can withdraw it',
          );
        }
        const { count } = await tx.boarding_diet_limits.updateMany({
          where: {
            id,
            tenant_id: tenantId,
            organization_id: row.organization_id,
            withdrawn_at: null,
          },
          data: {
            withdrawn_at: new Date(),
            withdrawn_by: actorId,
            withdraw_intent_id: intentId,
          },
        });
        const after = await find();
        if (!after) throw limitNotFound();
        if (count === 1) {
          await auditFact(tx, tenantId, actorId, 'withdraw', after);
        }
        return dietLimitView(after, actorId);
      })
      .catch(provenBeforeEffect),
  );
}
