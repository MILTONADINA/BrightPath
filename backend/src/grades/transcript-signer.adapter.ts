import { Injectable, ServiceUnavailableException } from '@nestjs/common';

/**
 * FR-013 / FR-018: the only code path that signs a transcript. It receives the opaque
 * custody reference of the active key version and the exact bytes, and returns a
 * detached signature. Key material is resolved inside the provider and never returned.
 */
export interface TranscriptSigner {
  sign(custodyRef: string, bytes: Buffer): Promise<Buffer>;
}

export const TRANSCRIPT_SIGNER = 'TRANSCRIPT_SIGNER';

/**
 * The production default: no signing provider is configured, so an official issuance is
 * refused (503) rather than signed by an ungoverned key. A real trust-lane adapter is an
 * owner decision and is bound here when approved.
 */
@Injectable()
export class UnconfiguredTranscriptSigner implements TranscriptSigner {
  sign(): Promise<Buffer> {
    throw new ServiceUnavailableException({
      code: 'TRANSCRIPT.SIGNER.UNCONFIGURED',
      message:
        'No transcript signing provider is configured; issuance is stopped',
    });
  }
}
