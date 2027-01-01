import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  RECORD_PROOF_MAX_AGE_MS,
  RELEASE_EVIDENCE_RECORD_DUTY,
  ReleaseEvidenceDuty,
} from './release-evidence-duty';
import type {
  ReleaseEvidenceProducer,
  ReleaseEvidenceProducerAuthority,
} from './release-evidence-producer.port';

/**
 * FR-023.a: the bound producer is a platform operator holding the record duty.
 * The release pipeline's own identity is on no roster and stays refused.
 */
@Injectable()
export class OperatorReleaseEvidenceProducerAuthority implements ReleaseEvidenceProducerAuthority {
  constructor(private readonly duty: ReleaseEvidenceDuty) {}

  async authorise(
    req: AuthenticatedRequest,
    tx?: Prisma.TransactionClient,
  ): Promise<ReleaseEvidenceProducer | null> {
    const producerId = await this.duty.holder(
      req,
      RELEASE_EVIDENCE_RECORD_DUTY,
      { tx, writes: true, maxProofAgeMs: RECORD_PROOF_MAX_AGE_MS },
    );
    return producerId
      ? { producerId, producerKind: 'PLATFORM_OPERATOR' }
      : null;
  }
}
