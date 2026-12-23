import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { approverOperation } from './approver-families';
import {
  assertTransaction,
  databaseNow,
  lockApproverSchool,
} from './approver-grants-clock.helper';
import {
  activePerson,
  nominations,
  schoolMember,
  type ApproverClient,
} from './approver-grants-read.helper';

export interface NamedApproverScope {
  tenantId: string;
  organizationId: string;
  family: string;
  personId: string;
  at: Date;
}
export type ApproverDecision =
  'NAMED_APPROVER' | 'APPROVER_NOT_NAMED_YET' | 'APPROVER_NOT_NAMED';

/** Uses the caller's transaction: a nomination is not an unscoped role grant. */
export async function schoolNamedApprover(
  client: ApproverClient,
  input: NamedApproverScope,
) {
  approverOperation(input.family);
  if (!input.tenantId || !Number.isFinite(input.at.getTime()))
    return { code: 'APPROVER_NOT_NAMED' as ApproverDecision, grant: null };
  const school = await client.organizations.findFirst({
    where: {
      id: input.organizationId,
      tenant_id: input.tenantId,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  if (!school || !(await activePerson(client, input.tenantId, input.personId)))
    return { code: 'APPROVER_NOT_NAMED' as ApproverDecision, grant: null };
  const rows = (
    await nominations(client, {
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      family: input.family,
      at: input.at,
    })
  ).filter(
    (row) =>
      row.granted_by !== row.principal_id && row.mfa_condition === 'NONE',
  );
  const grant = rows.find((row) => row.principal_id === input.personId) ?? null;
  // A nomination outlives a departure; approval does not (feature-30 FR-022).
  if (
    grant &&
    !(await schoolMember(
      client,
      input.tenantId,
      input.organizationId,
      input.personId,
    ))
  )
    return { code: 'APPROVER_NOT_NAMED' as ApproverDecision, grant: null };
  const code: ApproverDecision = grant
    ? 'NAMED_APPROVER'
    : rows.length === 0
      ? 'APPROVER_NOT_NAMED_YET'
      : 'APPROVER_NOT_NAMED';
  return { code, grant };
}

/** For a write that rests on the answer: the caller's read-committed
 * transaction holds the school grant lock until it commits, so a revocation is
 * either seen here or waits, and the database clock decides (FR-026).
 */
export async function requireSchoolNamedApproverForWrite(
  tx: Prisma.TransactionClient,
  input: Omit<NamedApproverScope, 'at'>,
) {
  assertTransaction(tx);
  await lockApproverSchool(tx, input.tenantId, input.organizationId);
  const at = await databaseNow(tx);
  if (!at) namedApproverRefused('APPROVER_NOT_NAMED', input.family);
  return requireSchoolNamedApprover(tx, { ...input, at });
}

export function namedApproverRefused(
  code: ApproverDecision,
  family: string,
): never {
  new Logger('NamedApprover').warn(`approval denied: ${code}`);
  throw new ForbiddenException({
    code,
    message:
      code === 'APPROVER_NOT_NAMED_YET'
        ? 'No approver named yet'
        : 'Named approver required',
    ...(code === 'APPROVER_NOT_NAMED_YET'
      ? { next_action: 'invite_and_name_approver', family }
      : {}),
  });
}

export async function requireSchoolNamedApprover(
  client: ApproverClient,
  input: NamedApproverScope,
) {
  const { code, grant } = await schoolNamedApprover(client, input);
  if (!grant) namedApproverRefused(code, input.family);
  return grant;
}
