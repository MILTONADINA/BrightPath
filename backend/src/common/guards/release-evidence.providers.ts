import type { Provider } from '@nestjs/common';
import { RELEASE_EVIDENCE_READER } from './release-evidence-admission.helper';
import { ReleaseEvidenceReaderProvider } from './release-evidence-reader.provider';

/**
 * Feature 40 FR-005 / FR-014: the evidence source ReleaseAdmissionGuard reads.
 * Binding it admits nothing: the guard serves only with a signed release
 * profile authority, and an absent or failing read is no evidence.
 */
export const RELEASE_EVIDENCE_PROVIDERS: Provider[] = [
  ReleaseEvidenceReaderProvider,
  {
    provide: RELEASE_EVIDENCE_READER,
    useExisting: ReleaseEvidenceReaderProvider,
  },
];
