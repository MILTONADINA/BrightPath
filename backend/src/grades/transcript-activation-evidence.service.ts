import { Injectable } from '@nestjs/common';
import { runActivationEvidence } from './transcript-activation-evidence.helper';
import type { CataloguedEvidenceCase } from './transcript-activation-case-catalogue.helper';

/**
 * FR-026 / US-90.14 / FR-027: reports the pre-activation evidence set. Activation is
 * ready only when every case passed in-process; any failed or not_evidenced case keeps it
 * blocked. Each case carries its FR-027 definition (expected result or denial, signal,
 * containment, recovery). Official issuance consults the same runner through
 * transcript-activation-gate.helper.ts and is refused while the report is blocked.
 */
@Injectable()
export class TranscriptActivationEvidenceService {
  async report(): Promise<{
    status: 'ready' | 'blocked';
    issuance_enabled: boolean;
    blocking: CataloguedEvidenceCase[];
    cases: CataloguedEvidenceCase[];
  }> {
    const { status, cases } = await runActivationEvidence();
    const blocking = cases.filter((c) => c.status !== 'passed');
    return {
      status,
      issuance_enabled:
        status === 'ready' && cases.length > 0 && blocking.length === 0,
      blocking,
      cases,
    };
  }
}
