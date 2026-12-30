import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ApproverFamily } from '../approver-grants/approver-families';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { nominations } from '../approver-grants/approver-grants-read.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import type { PrismaService } from '../prisma/prisma.service';

export interface ResearchApproverScope {
  tenantId: string;
  organizationId: string;
  family: ApproverFamily;
  personId: string;
}

/**
 * The shared approver check (feature 30 FR-022, FR-026, FR-037) decides; a
 * self-issued or second-factor nomination does not count here. Answers the id
 * of the nomination that admits, so a decision can record it. With a
 * transaction the check locks first and the caller's write rests on it.
 */
export async function requireResearchApprover(
  prisma: PrismaService,
  input: ResearchApproverScope,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  const { tenantId, organizationId, family, personId } = input;
  const approvers = new NamedApproverService(prisma, {
    user: { tenant_id: tenantId },
  });
  const code = await approvers.decision(organizationId, family, personId, tx);
  if (code !== 'NAMED_APPROVER') refuse(code);
  const client = tx ?? prisma;
  const at = await databaseNow(client);
  if (!at) refuse('APPROVER_NOT_NAMED');
  const usable = (
    await nominations(client, { tenantId, organizationId, family, at })
  ).filter(
    (row) =>
      row.granted_by !== row.principal_id && row.mfa_condition === 'NONE',
  );
  const own = usable.find((row) => row.principal_id === personId);
  if (!own)
    refuse(
      usable.length === 0 ? 'APPROVER_NOT_NAMED_YET' : 'APPROVER_NOT_NAMED',
    );
  return own.id;
}

function refuse(code: string): never {
  new Logger('ResearchNamedApprover').warn(`approval denied: ${code}`);
  throw new ForbiddenException({
    code,
    message:
      code === 'APPROVER_NOT_NAMED_YET'
        ? 'No approver named yet. Invite a person and name them as an approver.'
        : 'Named approver required',
  });
}
