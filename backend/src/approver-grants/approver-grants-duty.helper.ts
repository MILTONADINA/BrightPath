import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  createPrismaGrantStore,
  type GrantClient,
} from '../auth/principal-grant.store';
import { approverOperation } from './approver-families';
import { nominations, tenantDuties } from './approver-grants-read.helper';

/**
 * One lock per tenant and person, taken before the duty reads and held to the
 * end of the transaction, so two writes cannot each miss the other (FR-037).
 * Every path that grants a duty has to take this same key.
 */
export async function lockPersonDuties(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  tenantId: string,
  personId: string,
): Promise<void> {
  const key = `access-duty:${tenantId}:${personId}`.toLowerCase();
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

/**
 * The forbidden pairs in force at a school: the recorded ones, where a read
 * past its cap refuses, and those the grant store holds (feature-82 FR-017).
 */
export async function dutyRules(
  client: GrantClient,
  tenantId: string,
  organizationId: string | null,
) {
  const recorded = await client.access_duty_conflicts.findMany({
    where: {
      tenant_id: tenantId,
      OR: [{ organization_id: null }, { organization_id: organizationId }],
    },
    select: { operation_a: true, operation_b: true },
    take: 201,
  });
  if (recorded.length > 200)
    throw new ConflictException({ code: 'APPROVER_LOOKUP_INCOMPLETE' });
  return [
    ...recorded,
    ...(await createPrismaGrantStore(client).dutyConflicts(
      tenantId,
      organizationId,
    )),
  ];
}

/**
 * Whether the person holds today, at the school or tenant-wide, a duty
 * forbidden beside the family, however and in whatever order both were given.
 */
export async function holdsForbiddenDuty(
  client: GrantClient,
  input: {
    tenantId: string;
    organizationId: string;
    personId: string;
    family: string;
    at: Date;
  },
): Promise<boolean> {
  const { tenantId, organizationId, personId, at } = input;
  const operation = approverOperation(input.family);
  const forbidden = new Set(
    (await dutyRules(client, tenantId, organizationId)).flatMap((rule) => {
      if (rule.operation_a === operation) return [rule.operation_b];
      return rule.operation_b === operation ? [rule.operation_a] : [];
    }),
  );
  if (forbidden.size === 0) return false;
  const held = [
    ...(await nominations(client, { tenantId, organizationId, personId, at })),
    ...(await tenantDuties(client, tenantId, personId, at)).filter(
      (grant) => grant.effective_from <= at,
    ),
  ];
  return held.some((grant) =>
    grant.operations.some((held) => forbidden.has(held)),
  );
}
