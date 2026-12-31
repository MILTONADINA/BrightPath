import { Module } from '@nestjs/common';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import { ResponsePolicyEvidenceService } from './response-policy-evidence.service';

/**
 * Feature 79 security-content module. No controllers: the feature adds no
 * business endpoints (API Requirements). PrismaModule is @Global. The
 * AuthorityFieldGuard is registered as a global guard in AppModule, after the
 * throttler, so guard order is explicit.
 */
@Module({
  providers: [
    PublishedRedirectVersions,
    RedirectAllowlistService,
    ResponsePolicyEvidenceService,
  ],
  exports: [RedirectAllowlistService, ResponsePolicyEvidenceService],
})
export class SecurityContentModule {}
