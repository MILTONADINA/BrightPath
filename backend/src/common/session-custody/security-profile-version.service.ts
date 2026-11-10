import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  parseSecurityProfileParameters,
  type SecurityProfileVersion,
} from './security-profile.helper';

/**
 * BPA-SESSION-CUSTODY - loads the ONE approved security profile version the
 * deployment is bound to (FR-004). The binding is configuration
 * (SECURITY_PROFILE_ID + SECURITY_PROFILE_VERSION), never "latest": a newer
 * row does not silently re-bind a running deployment.
 *
 * Closed control-plane catalogue class (no tenant_id, server-derived scope).
 */
@Injectable()
export class SecurityProfileVersionService {
  private readonly logger = new Logger(SecurityProfileVersionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** The configured binding, or null when either variable is missing/invalid. */
  static bindingFromEnv(
    env: Record<string, string | undefined>,
  ): { profileId: string; version: number } | null {
    const profileId = env.SECURITY_PROFILE_ID;
    const version = env.SECURITY_PROFILE_VERSION;
    if (!profileId || !/^[A-Za-z0-9_.-]{1,100}$/.test(profileId)) return null;
    if (!version || !/^[1-9][0-9]{0,8}$/.test(version)) return null;
    return { profileId, version: Number(version) };
  }

  /** Returns null (activation refused) when absent or failing the closed schema. */
  async loadBound(binding: {
    profileId: string;
    version: number;
  }): Promise<SecurityProfileVersion | null> {
    const row = await this.prisma.security_profile_versions.findUnique({
      where: {
        profile_id_version: {
          profile_id: binding.profileId,
          version: binding.version,
        },
      },
    });
    if (!row) return null;
    const parsed = parseSecurityProfileParameters(row.parameters);
    if (!parsed.ok) {
      // Error names only (no values) - the parameters are not secrets, but the
      // readiness log stays value-free by rule.
      this.logger.warn(
        `security profile ${binding.profileId}@${binding.version} rejected: ${parsed.errors.length} schema error(s)`,
      );
      return null;
    }
    return {
      profileId: row.profile_id,
      version: row.version,
      parameters: parsed.parameters,
      evidenceMaxAgeSeconds: row.evidence_max_age_seconds,
    };
  }
}
