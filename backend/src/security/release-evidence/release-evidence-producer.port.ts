import { Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';

/** Feature 80 FR-023: who may record release evidence. */
export interface ReleaseEvidenceProducer {
  /** Server-derived identity; never taken from the request body. */
  producerId: string;
  producerKind: 'PLATFORM_OPERATOR' | 'RELEASE_PIPELINE';
}

export interface ReleaseEvidenceProducerAuthority {
  /**
   * The producer this authenticated request acts as, or null. A binding also
   * decides any step-up it requires.
   */
  authorise(req: AuthenticatedRequest): Promise<ReleaseEvidenceProducer | null>;
}

export const RELEASE_EVIDENCE_PRODUCER_AUTHORITY = Symbol(
  'RELEASE_EVIDENCE_PRODUCER_AUTHORITY',
);

/** The default binding: nobody is a producer until one is deliberately bound. */
@Injectable()
export class RefusingReleaseEvidenceProducerAuthority implements ReleaseEvidenceProducerAuthority {
  authorise(): Promise<ReleaseEvidenceProducer | null> {
    return Promise.resolve(null);
  }
}
