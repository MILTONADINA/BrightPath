import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveAssetLeafContext } from './asset-stock-model.helper';
import { publishAccountingPolicyVersion } from './asset-accounting-policy.helper';
import { AssetAccountingPolicyVersionDto } from './dto/asset-accounting-policy-versions.dto';

/**
 * FR-002 (BP-BLUEPRINT-0750-001): immutable accounting-policy versions. The
 * spec names no method vocabulary (LB-07-FINANCE undecided), so
 * `asset.accounting.policy.publish` has no grant source: every caller is
 * refused before any domain read (deny by default, OWNER-GRANT-001), and
 * valuation keeps answering POLICY_MISSING.
 */
@Injectable()
export class AssetAccountingPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(userId: string, dto: AssetAccountingPolicyVersionDto) {
    const ctx = await resolveAssetLeafContext(
      this.prisma,
      userId,
      'asset.accounting.policy.publish',
    );
    return publishAccountingPolicyVersion(this.prisma, ctx, userId, dto);
  }
}
