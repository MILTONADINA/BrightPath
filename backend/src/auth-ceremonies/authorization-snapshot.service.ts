import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type Assurance,
  attachSnapshot,
  type AuthorizationSnapshot,
  type AuthorizationSources,
  buildAuthorizationSnapshot,
  readSnapshot,
} from './authorization-snapshot.helper';
import {
  decideOperation,
  type OperationRequirement,
} from './capability-decision.helper';

const REVOKED_STATUSES = new Set(['suspended', 'locked', 'revoked', 'disabled']);
const ACTIVE_TENANT_STATUSES = new Set(['active', 'trial']);
const ACTIVE_SUBSCRIPTIONS = new Set(['active', 'trialing']);

/**
 * Live Prisma-backed sources for the FR-014 snapshot. Every read is keyed by
 * the authenticated subject and the tenant derived from that subject's live
 * row, never by a client-supplied tenant or role.
 *
 * Grants: OWNER-GRANT-001 is undecided and no capability grant table exists,
 * so `grants` answers no capabilities (deny-by-default). Binding a grant
 * source is the only change needed to enable capability-gated operations.
 */
@Injectable()
export class AuthorizationSnapshotService implements AuthorizationSources {
  constructor(private readonly prisma: PrismaService) {}

  async user(subjectId: string) {
    const row = await this.prisma.public_users.findFirst({
      where: { id: subjectId },
      select: { status: true, deleted_at: true, tenant_id: true },
    });
    if (!row) return null;
    return {
      active: row.status === 'active' && row.deleted_at === null,
      tenantId: row.tenant_id,
    };
  }

  async tenant(tenantId: string) {
    const row = await this.prisma.tenants.findFirst({
      where: { id: tenantId },
      select: { status: true, subscription_status: true },
    });
    if (!row) return null;
    return {
      active: ACTIVE_TENANT_STATUSES.has(row.status),
      subscriptionActive: ACTIVE_SUBSCRIPTIONS.has(row.subscription_status ?? ''),
    };
  }

  grants(): Promise<string[]> {
    return Promise.resolve([]);
  }

  async revoked(subjectId: string): Promise<boolean> {
    const row = await this.prisma.public_users.findFirst({
      where: { id: subjectId },
      select: { status: true },
    });
    return !row || REVOKED_STATUSES.has(row.status);
  }

  /** Builds the snapshot once per request; later calls read the same frozen value. */
  async forRequest(
    req: object,
    session: { subjectId: string; assurance: Assurance; leafSchoolId: string | null },
  ): Promise<AuthorizationSnapshot> {
    const existing = readSnapshot(req);
    if (existing) return existing;
    const snapshot = await buildAuthorizationSnapshot(this, session);
    attachSnapshot(req, snapshot);
    return snapshot;
  }

  /** Throws the generic capability denial unless the snapshot allows the operation. */
  require(snapshot: AuthorizationSnapshot, need: OperationRequirement): void {
    const decision = decideOperation(snapshot, need);
    if (!decision.allowed) {
      throw new DomainException(
        ErrorCode.AUTH_CAPABILITY_DENIED,
        'You do not have permission for this operation.',
      );
    }
  }
}
