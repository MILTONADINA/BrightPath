import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { databaseNow } from '../../approver-grants/approver-grants-clock.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import {
  governanceContent,
  validateGovernanceCommand,
  type ResearchGovernanceCommand,
} from './research-governance-command';
import {
  requireGovernanceApprover,
  requireGovernanceSubject,
} from './research-governance-authority.helper';
import { governanceResource } from './research-governance-write.helper';

/** A2/A3: independent effective-dated grant checks, append-only decisions.
 */
@Injectable()
export class ResearchGovernanceService {
  constructor(private readonly prisma: PrismaService) {}

  async decide(
    context: UniversityAuthorizationContext,
    command: ResearchGovernanceCommand,
  ) {
    // Copy before awaiting: authorization, writes and replay bind one request.
    const c = {
      ...command,
      validFrom: new Date(command.validFrom),
      validTo: new Date(command.validTo),
    };
    validateGovernanceCommand(c);
    const content = governanceContent(c);
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Takes the school grant lock: every writer of this ledger is
          // serialized per school before its first read.
          const grantId = await requireGovernanceApprover(
            this.prisma,
            tx,
            context,
            c,
          );
          // feature-30 FR-026: the database clock, read after the lock.
          const now = await databaseNow(tx);
          if (!now) {
            throw new ConflictException({ code: 'RESEARCH_GOVERNANCE_RETRY' });
          }
          const staffId = await requireGovernanceSubject(
            tx,
            context.tenantId,
            c,
          );
          const prior = await tx.research_governance_decisions.findFirst({
            where: {
              tenant_id: context.tenantId,
              organization_id: c.organizationId,
              intent_id: c.intentId,
            },
          });
          if (prior) {
            if (
              prior.request_content !== content ||
              prior.actor_id !== context.userId
            ) {
              throw new ConflictException({
                code: 'RESEARCH_GOVERNANCE_INTENT_CONFLICT',
              });
            }
            return prior;
          }
          const ending = c.action === 'end' || c.action === 'revoke';
          // An ending is stored with the server clock, so a past request date
          // is harmless; an authority that has already run out cannot end.
          if (ending && c.validTo <= now) {
            throw new ConflictException({
              code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT',
            });
          }
          if (!ending && c.validFrom < now) {
            throw new ConflictException({
              code: 'RESEARCH_GOVERNANCE_BACKDATE_REFUSED',
            });
          }
          const resourceId = await governanceResource(
            tx,
            context.tenantId,
            context.userId,
            c,
            staffId,
          );
          const decision = await tx.research_governance_decisions.create({
            data: {
              tenant_id: context.tenantId,
              organization_id: c.organizationId,
              subject_user_id: c.subjectUserId,
              actor_id: context.userId,
              approver_grant_id: grantId,
              action: c.action,
              project_id: c.projectId ?? null,
              capability: c.capability ?? null,
              resource_id: resourceId,
              supersedes_id: c.supersedesId ?? null,
              reason: c.reason,
              evidence: c.evidence,
              provenance: c.provenance,
              // FR-031: an ending is effective when recorded, so it carries
              // the server clock and never a later date from the request.
              valid_from: ending ? now : c.validFrom,
              valid_to: c.validTo,
              intent_id: c.intentId,
              request_content: content,
            },
          });
          await writeAuditWithFact(tx, {
            data: {
              tenant_id: context.tenantId,
              school_id: c.organizationId,
              user_id: context.userId,
              action: `research.governance.${c.action}`,
              resource_type: 'research_governance_decision',
              resource_id: decision.id,
              status: 'success',
            },
          });
          return decision;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        new Logger(ResearchGovernanceService.name).warn(
          'Research governance authorization denied',
        );
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        // P2028: the wait for the school lock outlived the transaction.
        ['P2002', 'P2028', 'P2034'].includes(error.code)
      ) {
        throw new ConflictException({ code: 'RESEARCH_GOVERNANCE_RETRY' });
      }
      throw error;
    }
  }
}
