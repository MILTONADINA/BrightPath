import { Injectable } from '@nestjs/common';
import {
  SYSTEM_EMAIL_PURPOSES,
  type SystemEmailPurpose,
} from './system-email-issuance.types';
import type { SystemEmailResolver } from './system-email-boundary.types';

/** Empty until purpose-specific source adapters are reviewed and installed. */
@Injectable()
export class SystemEmailResolverRegistry {
  private readonly resolvers = new Map<
    SystemEmailPurpose,
    SystemEmailResolver
  >();

  register(purpose: SystemEmailPurpose, resolver: SystemEmailResolver): void {
    if (!SYSTEM_EMAIL_PURPOSES.includes(purpose) || this.resolvers.has(purpose))
      throw new Error('SYSTEM_EMAIL_INVALID_RESOLVER');
    this.resolvers.set(purpose, resolver);
  }

  get(purpose: SystemEmailPurpose): SystemEmailResolver | undefined {
    return this.resolvers.get(purpose);
  }
}
