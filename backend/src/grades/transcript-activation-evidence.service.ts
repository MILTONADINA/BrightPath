import { Injectable } from '@nestjs/common';
import {
  runActivationEvidence,
  type EvidenceCase,
} from './transcript-activation-evidence.helper';

/**
 * FR-026 / US-90.14: reports the pre-activation evidence set. Activation is ready only
 * when every case passed in-process; any failed or not_evidenced case keeps it blocked.
 */
@Injectable()
export class TranscriptActivationEvidenceService {
  async report(): Promise<{
    status: 'ready' | 'blocked';
    blocking: EvidenceCase[];
    cases: EvidenceCase[];
  }> {
    const { status, cases } = await runActivationEvidence();
    return {
      status,
      blocking: cases.filter((c) => c.status !== 'passed'),
      cases,
    };
  }
}
