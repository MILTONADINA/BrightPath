import { Injectable } from '@nestjs/common';
import { resolveTxt } from 'dns/promises';
import type { DomainProofReader } from './platform-tenant-domain-claim.helper';

/**
 * feature-36 FR-021. Production proof reader: TXT values from DNS. Failures
 * are surfaced to the helper, which treats them as "no proof" (fail closed).
 */
@Injectable()
export class DnsDomainProofReader implements DomainProofReader {
  async resolveTxt(name: string): Promise<string[]> {
    const records = await resolveTxt(name);
    return records.map((chunks) => chunks.join(''));
  }
}
