import { Injectable } from '@nestjs/common';

/**
 * Scanner boundary for FR-012. The scanner product and the allowed formats
 * are owner decisions (D3-FILE-SCANNER folded into D3-FILE-FORMATS), so the
 * lifecycle is scanner-agnostic: an adapter submits a quarantined object and
 * the conclusion arrives through POST /internal/files/{id}/scan-result.
 */
export const FILE_SCAN_OUTCOMES = [
  'CLEAN',
  'MALICIOUS',
  'UNSUPPORTED',
  'TIMEOUT',
  'OUTAGE',
  'ERROR',
] as const;

export type FileScanOutcome = (typeof FILE_SCAN_OUTCOMES)[number];

/** Outcomes that can never conclude a scan. */
export const INCONCLUSIVE_SCAN_OUTCOMES: readonly FileScanOutcome[] =
  Object.freeze(['TIMEOUT', 'OUTAGE', 'ERROR'] as const);

/** Outcomes that conclusively reject the object. */
export const REJECTING_SCAN_OUTCOMES: readonly FileScanOutcome[] =
  Object.freeze(['MALICIOUS', 'UNSUPPORTED'] as const);

export interface FileScanSubmission {
  fileId: string;
  policyVersion: string;
}

export interface FileScanSubmissionReceipt {
  /** `false` means nothing was submitted; the object stays QUARANTINED. */
  accepted: boolean;
  outcome?: FileScanOutcome;
}

export const FILE_SCANNER_ADAPTER = Symbol('FILE_SCANNER_ADAPTER');

export interface FileScannerAdapter {
  submit(submission: FileScanSubmission): Promise<FileScanSubmissionReceipt>;
}

/**
 * The only adapter in the build: no live provider, no keys. It reports an
 * OUTAGE, which FR-012 treats as inconclusive, so it can never make an object
 * usable.
 */
@Injectable()
export class NoLiveFileScannerAdapter implements FileScannerAdapter {
  submit(): Promise<FileScanSubmissionReceipt> {
    return Promise.resolve({ accepted: false, outcome: 'OUTAGE' });
  }
}
