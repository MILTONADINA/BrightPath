import {
  appendRoundAssignment,
  appendRoundRevocation,
  validateRoundRevocation,
} from './security-round-assignment-persistence.helper';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  afterSecurityCursor,
  decodeSecurityCursor,
  securityIntentDigest,
  securityPage,
  securityPageLimit,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';
import type { SecurityOpsCursorQueryDto } from './dto/security-operations.dto';
import { assignmentView } from './security-governed-views.helper';
import {
  invalidLifecycleCommand,
  lifecycleScope,
} from './security-governed-lifecycle.helper';
import {
  SECURITY_ROUND_APPROVERS,
  requireRoundApprover,
  requireRoundReader,
  validateAssignmentIssue,
  type SecurityRoundApprovers,
  type RoundAssignmentIssue,
  type RoundAssignmentRevocation,
} from './security-round-assignment-lifecycle.helper';

/** Append-only authority: reassignment revokes one immutable assignment and
 * creates another in the SAME transaction. Registration/admission is separate.
 */
@Injectable()
export class SecurityRoundAssignmentLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(SECURITY_ROUND_APPROVERS)
    private readonly approvers?: SecurityRoundApprovers,
  ) {}

  /** Own-school assignments, for a named approver only. */
  async list(actor: SecurityActor, query: SecurityOpsCursorQueryDto) {
    await requireRoundReader(this.approvers, this.prisma, actor);
    const limit = securityPageLimit(query.limit);
    const rows = await this.prisma.security_round_assignments.findMany({
      where: {
        ...lifecycleScope(actor),
        ...afterSecurityCursor(decodeSecurityCursor(query.cursor)),
      },
      include: { revocation: { select: { id: true } } },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const page = securityPage(rows, limit);
    return {
      ...page,
      data: page.data.map(assignmentView),
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async issue(
    actor: SecurityActor,
    command: RoundAssignmentIssue,
    now = new Date(),
  ) {
    validateAssignmentIssue(command);
    return await withNaturalKeyLock(
      this.prisma,
      'security-round-authority',
      [actor.tenantId, actor.schoolId, command.roundId],
      async (tx) => {
        await requireRoundApprover(
          this.approvers,
          tx,
          actor,
          command.officerId,
        );
        return appendRoundAssignment(tx, actor, command, now);
      },
    );
  }

  async revoke(
    actor: SecurityActor,
    command: RoundAssignmentRevocation,
    now = new Date(),
  ) {
    validateRoundRevocation(command);
    const assignment = await this.prisma.security_round_assignments.findFirst({
      where: { ...lifecycleScope(actor), id: command.assignmentId },
    });
    if (!assignment) throw securityRecordNotFound();
    return withNaturalKeyLock(
      this.prisma,
      'security-round-authority',
      [actor.tenantId, actor.schoolId, assignment.round_id],
      async (tx) => {
        await requireRoundApprover(
          this.approvers,
          tx,
          actor,
          assignment.officer_id,
        );
        return appendRoundRevocation(tx, actor, command, now);
      },
    );
  }

  async reassign(
    actor: SecurityActor,
    revocation: RoundAssignmentRevocation,
    replacement: RoundAssignmentIssue,
    now = new Date(),
  ) {
    validateRoundRevocation(revocation);
    validateAssignmentIssue(replacement);
    if (revocation.id === replacement.id) invalidLifecycleCommand();
    return withNaturalKeyLock(
      this.prisma,
      'security-round-authority',
      [actor.tenantId, actor.schoolId, replacement.roundId],
      async (tx) => {
        const prior = await tx.security_round_assignments.findFirst({
          where: {
            ...lifecycleScope(actor),
            id: revocation.assignmentId,
            round_id: replacement.roundId,
          },
        });
        if (!prior) throw securityRecordNotFound();
        await requireRoundApprover(this.approvers, tx, actor, prior.officer_id);
        await requireRoundApprover(
          this.approvers,
          tx,
          actor,
          replacement.officerId,
        );
        const digest = securityIntentDigest(
          'security.round.assignment.reassign',
          actor,
          { revocation, replacement },
        );
        const revoked = await appendRoundRevocation(
          tx,
          actor,
          revocation,
          now,
          digest,
        );
        const assigned = await appendRoundAssignment(
          tx,
          actor,
          replacement,
          now,
          digest,
        );
        return { revocation: revoked, assignment: assigned };
      },
    );
  }
}
