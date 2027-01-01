/**
 * Who may act: the person the school named for the family (a stored nomination),
 * with this session's second factor. Read again under the lock in the writing
 * transaction, and again before a stored answer is returned.
 */
import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import { storedAnswer } from '../../common/interceptors/stored-answer.helper';
import type { LiveAuthority } from '../../institution-rules/institution-rules-draft-act.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  isRecordFamily,
  RECORD_APPROVERS,
  type RecordFamily,
} from './records.families';

export interface RecordRequest {
  method?: string;
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    sessionId?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  headers?: Record<string, string | string[] | undefined>;
  body?: { organization_id?: unknown; family?: unknown };
  query?: { organization_id?: unknown; family?: unknown };
}

const logger = new Logger('UniversityRecords');

export function denyRecords(): never {
  logger.warn('record denied: not the named person');
  throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
}

export function stepUpRecords(): never {
  throw new DomainException(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'A second factor is required for this action',
  );
}

export async function isNamedFor(
  prisma: PrismaService,
  user: RecordRequest['user'],
  organizationId: string,
  family: RecordFamily,
  tx?: Prisma.TransactionClient,
): Promise<boolean> {
  return new NamedApproverService(prisma, { user }).isNamedApprover(
    organizationId,
    RECORD_APPROVERS[family],
    user?.sub ?? '',
    tx,
  );
}

export const recordAuthority =
  (
    prisma: PrismaService,
    request: RecordRequest,
    family: RecordFamily,
  ): LiveAuthority =>
  async (tx, ctx) => {
    const proof = await loadSessionElevation(tx, ctx.userId, ctx.sessionId);
    if (!proof) stepUpRecords();
    const user = request.user;
    if (!(await isNamedFor(prisma, user, ctx.organizationId, family, tx)))
      denyRecords();
  };

/** A stored answer passes the same live read as the act it repeats. */
export const replayedWhileNamed: ReplayView = async (
  prisma,
  _tenantId,
  cached,
  context,
) => {
  const request = context?.switchToHttp().getRequest<RecordRequest>();
  const answer = storedAnswer(cached) as { organization_id?: string };
  const family = request?.body?.family;
  const userId = request?.user?.sub;
  const organizationId = answer?.organization_id;
  if (!request || !userId || !organizationId || !isRecordFamily(family))
    return denyRecords();
  await prisma.$transaction((tx) =>
    recordAuthority(
      prisma,
      request,
      family,
    )(tx, {
      tenantId: request.user?.tenant_id ?? '',
      organizationId,
      userId,
      sessionId: request.user?.sessionId ?? null,
    }),
  );
  return cached;
};
