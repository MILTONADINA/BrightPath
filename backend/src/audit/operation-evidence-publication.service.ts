import { Injectable, ServiceUnavailableException } from '@nestjs/common';

/** Q8 does not authorize treating a retained failed run as passing evidence.
 * The current link schema has no result/producer/supersession contract, so no
 * tenant CRUD or success-shaped pipeline writer is exposed. Pipeline admission
 * and a compatible append-only result contract must precede persistence.
 */
@Injectable()
export class OperationEvidencePublicationService {
  record(): never {
    throw new ServiceUnavailableException({
      code: 'OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE',
      available: false,
    });
  }
}
