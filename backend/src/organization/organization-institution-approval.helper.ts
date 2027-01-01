import { HttpException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { InstitutionSetupCapability } from '../common/capabilities/institution-model-setup.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { InstitutionSetupAuthority } from './organization-institutions-authority';
import {
  type SetupActor,
  versionConflict,
} from './organization-institutions-scope.helper';
import { lockSchoolAndAssertDuty } from './organization-institution-duty.helper';
import type { PublicationApproval } from './organization-institution-approval.types';
import type { InstitutionModelPublicationDto } from './dto/organization-institution-drafts.dto';

export type Draft = {
  id: string;
  draft_no: number;
  base_version_no: number;
  drafted_by: string;
};

/** The two reads of a draft table a publication makes under the lock. */
export interface DraftReads {
  findFirst(args: {
    where: Record<string, unknown>;
    orderBy?: { draft_no: 'desc' };
  }): Promise<{ id: string } | null>;
}

/** The checks one publication makes inside its writing transaction. */
export function publicationApproval(
  authority: InstitutionSetupAuthority,
  actor: SetupActor,
  organizationId: string,
  capability: InstitutionSetupCapability,
  dto: InstitutionModelPublicationDto,
  draft: Draft,
  drafts: (tx: Prisma.TransactionClient) => DraftReads,
): PublicationApproval {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: organizationId,
  };
  return {
    content: {
      actor: actor.userId,
      draft_id: draft.id,
      draft_no: String(dto.draft_no),
    },
    inTransaction: async (tx) => {
      await lockSchoolAndAssertDuty(
        tx,
        authority,
        actor,
        capability,
        organizationId,
      );
      return beforeWrite(async () => {
        const newest = await drafts(tx).findFirst({
          where: scope,
          orderBy: { draft_no: 'desc' },
        });
        if (newest?.id !== draft.id || draft.draft_no !== dto.draft_no) {
          throw versionConflict(draft.base_version_no || null);
        }
        // Every drafter since the last publication is an author.
        const own = await drafts(tx).findFirst({
          where: {
            ...scope,
            base_version_no: draft.base_version_no,
            drafted_by: actor.userId,
          },
        });
        if (own) {
          throw new DomainException(
            ErrorCode.SECURITY_VERSION_SELF_APPROVAL,
            'A person who drafted this cannot publish it',
          );
        }
        return { drafted_by: draft.drafted_by, draft_id: draft.id };
      });
    },
  };
}

/**
 * A refusal the writer raises is raised before its commit (nothing was kept),
 * so it frees the Idempotency-Key. Any other failure keeps it.
 */
export async function released<T>(publish: () => Promise<T>): Promise<T> {
  try {
    return await publish();
  } catch (error) {
    if (error instanceof HttpException) {
      Object.assign(error, { provenNoEffect: true });
    }
    throw error;
  }
}
