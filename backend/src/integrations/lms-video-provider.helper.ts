/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) FR-001 / US-72.1: capability admission
 * and the profile-row -> policy-facts projection.
 *
 * Admission is deny-by-default: the caller's school-scoped role rows in the
 * JWT tenant are read, and the operation is admitted only when one of them is
 * granted in `LMS_VIDEO_PROVIDER_GRANTS` (all empty until OWNER-GRANT-001).
 * A school the caller holds no role in is indistinguishable from a denial
 * (no existence leak). Authorization denials are logged without identifiers.
 */
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  VIDEO_APPROVAL_INPUTS,
  type VideoApprovalInput,
  type VideoOperation,
  type VideoOperationVerdict,
  type VideoProviderProfileFacts,
} from '../common/graph-lms-video-provider-policy-helper';
import {
  isLmsVideoProviderGranted,
  isVideoOperationListedByReleaseProfile,
  type LmsVideoProviderOperation,
} from '../common/capabilities/lms-video-provider.capabilities';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

export const LMS_VIDEO_CAPABILITY_KEY = 'lms-video-provider:capability';

/** Route decorator naming the single capability an endpoint requires. */
export const RequireLmsVideoCapability = (
  operation: LmsVideoProviderOperation,
): MethodDecorator & ClassDecorator =>
  SetMetadata(LMS_VIDEO_CAPABILITY_KEY, operation);

/** Server-derived scope of an admitted caller. */
export interface LmsVideoActor {
  readonly userId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly operation: LmsVideoProviderOperation;
}

export type LmsVideoRequest = AuthenticatedRequest & {
  lmsVideoActor?: LmsVideoActor;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function denied(): DomainException {
  return new DomainException(
    ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED,
    'This operation is not available to you.',
  );
}

function requestedOrganization(req: LmsVideoRequest): string | null {
  const raw = req.query?.organization_id;
  if (raw === undefined) return null;
  if (typeof raw !== 'string' || !UUID_RE.test(raw)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'organization_id must be a UUID',
      { field: 'organization_id' },
    );
  }
  return raw.toLowerCase();
}

/**
 * Resolve the ADR-006 leaf school and admit the capability. Throws the same
 * 403 for "no tenant", "no role in that school" and "role not granted".
 */
export async function admitLmsVideoCapability(
  prisma: PrismaService,
  req: LmsVideoRequest,
  operation: LmsVideoProviderOperation,
): Promise<LmsVideoActor> {
  const userId = req.user?.sub;
  const tenantId = req.user?.tenant_id;
  if (!userId || !tenantId) throw denied();
  const wanted = requestedOrganization(req);

  const rows = await prisma.user_roles.findMany({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: wanted ?? { not: null },
    },
    select: { role: true, organization_id: true },
    orderBy: { organization_id: 'asc' },
    take: 100,
  });

  const organizations = [
    ...new Set(
      rows
        .map((row) => row.organization_id)
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];
  if (organizations.length === 0) throw denied();
  if (organizations.length > 1) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'organization_id is required when you belong to more than one school',
      { field: 'organization_id' },
    );
  }
  const organizationId = organizations[0];
  const roles = rows
    .filter((row) => row.organization_id === organizationId)
    .map((row) => row.role);
  if (!isLmsVideoProviderGranted(operation, roles)) throw denied();
  return { userId, tenantId, organizationId, operation };
}

/** Nest guard wrapper around `admitLmsVideoCapability`. Fails closed. */
@Injectable()
export class LmsVideoCapabilityGuard implements CanActivate {
  private readonly logger = new Logger(LmsVideoCapabilityGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const operation = this.reflector.getAllAndOverride<
      LmsVideoProviderOperation | undefined
    >(LMS_VIDEO_CAPABILITY_KEY, [context.getHandler(), context.getClass()]);
    if (!operation) throw denied();
    const req = context.switchToHttp().getRequest<LmsVideoRequest>();
    try {
      req.lmsVideoActor = await admitLmsVideoCapability(
        this.prisma,
        req,
        operation,
      );
      return true;
    } catch (error) {
      if (
        error instanceof DomainException &&
        error.code === ErrorCode.LMS_VIDEO_CAPABILITY_NOT_GRANTED
      ) {
        // No user, tenant or school identifier is logged (CLAUDE.md rule 8).
        this.logger.warn(`lms-video capability denied: ${operation}`);
      }
      throw error;
    }
  }
}

/** Profile row columns read by the profile view (no audit or actor fields). */
export const PROFILE_FACT_SELECT = {
  operation: true,
  provider_ref: true,
  account_ref: true,
  country_code: true,
  age_policy_ref: true,
  privacy_evidence_ref: true,
  accessibility_evidence_ref: true,
  custody_ref: true,
  webhook_reconciliation_ref: true,
  outage_ref: true,
  residency_retention_ref: true,
  cost_owner_ref: true,
  kill_switch_ref: true,
  kill_switch_tripped: true,
} as const;

export interface ProfileFactRow {
  operation: string;
  provider_ref: string | null;
  account_ref: string | null;
  country_code: string | null;
  age_policy_ref: string | null;
  privacy_evidence_ref: string | null;
  accessibility_evidence_ref: string | null;
  custody_ref: string | null;
  webhook_reconciliation_ref: string | null;
  outage_ref: string | null;
  residency_retention_ref: string | null;
  cost_owner_ref: string | null;
  kill_switch_ref: string | null;
  kill_switch_tripped: boolean | null;
}

const isVideoOperation = (value: string): value is VideoOperation =>
  value === 'schedule' || value === 'join' || value === 'record';

/**
 * Project a stored evidence row into policy facts. The release-profile fact is
 * NEVER read from the row: it comes only from the signed-profile projection.
 */
export function profileRowToFacts(
  row: ProfileFactRow,
): VideoProviderProfileFacts | null {
  if (!isVideoOperation(row.operation)) return null;
  return {
    operation: row.operation,
    release_profile_lists_operation: isVideoOperationListedByReleaseProfile(
      row.operation,
    ),
    provider_ref: row.provider_ref,
    account_ref: row.account_ref,
    country_code: row.country_code,
    age_policy_ref: row.age_policy_ref,
    privacy_evidence_ref: row.privacy_evidence_ref,
    accessibility_evidence_ref: row.accessibility_evidence_ref,
    custody_ref: row.custody_ref,
    webhook_reconciliation_ref: row.webhook_reconciliation_ref,
    outage_ref: row.outage_ref,
    residency_retention_ref: row.residency_retention_ref,
    cost_owner_ref: row.cost_owner_ref,
    kill_switch_ref: row.kill_switch_ref,
    kill_switch_tripped: row.kill_switch_tripped,
  };
}

/** The operator view of one verdict: present and missing inputs, never refs. */
export interface LmsVideoOperationStatus {
  operation: VideoOperation;
  enabled: boolean;
  evidence_recorded: boolean;
  release_profile_listed: boolean;
  kill_switch_tripped: boolean;
  missing: VideoApprovalInput[];
  present: VideoApprovalInput[];
}

export function toOperationStatus(
  verdict: VideoOperationVerdict,
  evidenceRecorded: boolean,
): LmsVideoOperationStatus {
  const missing = [...verdict.missing];
  return {
    operation: verdict.operation,
    enabled: verdict.enabled,
    evidence_recorded: evidenceRecorded,
    release_profile_listed: !missing.includes('release_profile'),
    kill_switch_tripped: verdict.kill_switch_tripped,
    missing,
    present: VIDEO_APPROVAL_INPUTS.filter((input) => !missing.includes(input)),
  };
}
