import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { DISABLED_PROFILE_STATUSES } from '../auth/account-access-status';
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

/**
 * public_users statuses that revoke the snapshot session: the one access-ending
 * list (INV-AUTHZ-195) plus the lockout and revocation states this row carries.
 */
const REVOKED_STATUSES = new Set([
  'locked',
  'revoked',
  ...DISABLED_PROFILE_STATUSES,
]);
const ACTIVE_TENANT_STATUSES = new Set(['active', 'trial']);
const ACTIVE_SUBSCRIPTIONS = new Set(['active', 'trialing']);

/**
 * The single rule that turns one live tenants row into snapshot tenant state.
 * Exported so the request snapshot (backend/src/auth/request-authorization-
 * snapshot.helper.ts) derives core and guard tenant state from ONE read.
 */
export function tenantStateFromRow(row: {
  status: string;
  subscription_status: string | null;
}): { active: boolean; subscriptionActive: boolean } {
  return {
    active: ACTIVE_TENANT_STATUSES.has(row.status),
    subscriptionActive: ACTIVE_SUBSCRIPTIONS.has(row.subscription_status ?? ''),
  };
}

/** public_users fields both `user` and `revoked` derive from (one row read). */
export const SNAPSHOT_USER_SELECT = {
  status: true,
  deleted_at: true,
  tenant_id: true,
} as const;

type SnapshotUserRow = {
  status: string;
  deleted_at: Date | null;
  tenant_id: string | null;
};

/** Source `user` answer from one public_users row. */
export function snapshotUserFromRow(row: SnapshotUserRow | null) {
  if (!row) return null;
  return {
    active: row.status === 'active' && row.deleted_at === null,
    tenantId: row.tenant_id,
  };
}

/** Source `revoked` answer from the same public_users row. */
export function snapshotRevokedFromRow(
  row: { status: string } | null,
): boolean {
  return !row || REVOKED_STATUSES.has(row.status);
}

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
      select: SNAPSHOT_USER_SELECT,
    });
    return snapshotUserFromRow(row);
  }

  async tenant(tenantId: string) {
    const row = await this.prisma.tenants.findFirst({
      where: { id: tenantId },
      select: { status: true, subscription_status: true },
    });
    return row ? tenantStateFromRow(row) : null;
  }

  grants(): Promise<string[]> {
    return Promise.resolve([]);
  }

  async revoked(subjectId: string): Promise<boolean> {
    const row = await this.prisma.public_users.findFirst({
      where: { id: subjectId },
      select: { status: true },
    });
    return snapshotRevokedFromRow(row);
  }

  /**
   * Builds the snapshot once per request; later calls read the same frozen
   * value. When the guard chain already took the request snapshot, its
   * server-derived leaf school and assurance win over the caller's session
   * hints. A snapshot of a different subject fails closed.
   */
  async forRequest(
    req: object,
    session: {
      subjectId: string;
      assurance: Assurance;
      leafSchoolId: string | null;
    },
  ): Promise<AuthorizationSnapshot> {
    const existing = readSnapshot(req);
    if (existing) {
      if (existing.subjectId !== session.subjectId) {
        throw new DomainException(
          ErrorCode.AUTH_CAPABILITY_DENIED,
          'You do not have permission for this operation.',
        );
      }
      return existing;
    }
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
