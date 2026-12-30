/**
 * Scanner port. No scanner or malware policy is named (D3-FILE-FORMATS,
 * OWNER-EXPORT-FILE-SUCCESSORS (a)); the default binding reports UNAVAILABLE,
 * so an object stays quarantined and a scan never defaults to usable.
 */
export const FILE_SCANNER = Symbol('FILE_SCANNER');

export type ScanVerdict = 'CLEAN' | 'REJECTED' | 'UNAVAILABLE';

export interface FileScannerPort {
  readonly policyVersion: string;
  scan(bytes: Buffer, mimeType: string): Promise<ScanVerdict>;
}

export class UnconfiguredFileScanner implements FileScannerPort {
  readonly policyVersion = 'none';
  scan(): Promise<ScanVerdict> {
    return Promise.resolve('UNAVAILABLE');
  }
}
