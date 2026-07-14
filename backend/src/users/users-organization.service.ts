import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Result of resolving the caller's organization context from their profile. */
export interface MyOrganizationResult {
  organizationId: string | null;
}

/**
 * Resolves the current user's organization id from their own profile row.
 *
 * `organization_id` is the canonical column (same FK as the legacy `school_id`,
 * both point at organizations.id) so we prefer it and fall back to `school_id`
 * during the expand-contract transition window. Purely self-scoped: the id is
 * always the JWT `sub`, never a client-supplied value.
 */
@Injectable()
export class UsersOrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  /** The current user's organization id, or null when none is set. */
  async myOrganizationId(userId: string): Promise<MyOrganizationResult> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { organization_id: true, school_id: true },
    });
    return {
      organizationId: profile?.organization_id ?? profile?.school_id ?? null,
    };
  }
}
