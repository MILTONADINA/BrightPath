import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  disableFactorsAndEndAssurance,
  removeFactorByIdAndEndAssurance,
} from './factor-removal-revocation.helper';

/**
 * Feature 42 FR-010 / US-42.4 factor-removal paths that end assurance.
 *
 * Replaces the legacy SecurityMfaService.removeMfaMethodById (a bare
 * `user_mfa.delete`) and SecurityMfaService.disableMFA (a bare updateMany) on
 * the controller paths: removing or disabling a factor ends every elevation
 * and every device and BFF session of the factor owner in the same
 * transaction. Tenant isolation for by-id removal is enforced through the
 * owner's profile (user_mfa has no tenant_id).
 */
@Injectable()
export class SecurityMfaMethodsService {
  constructor(private readonly prisma: PrismaService) {}

  /** DELETE /security/mfa-methods/:id — remove one factor, tenant-scoped. */
  removeById(callerId: string, mfaId: string): Promise<{ success: true }> {
    return removeFactorByIdAndEndAssurance(this.prisma, callerId, mfaId);
  }

  /** Disable every factor of one user and end their assurance. */
  async disableAll(userId: string): Promise<{ success: true }> {
    await disableFactorsAndEndAssurance(this.prisma, userId);
    return { success: true };
  }
}
