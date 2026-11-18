import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { lmsFeature67OperationDisabled } from './lms-forums-legacy-bridge.helper';

/** Injection token of the approved sequential-unlocking enablement source. */
export const LMS_SEQUENTIAL_UNLOCKING_ENABLEMENT = Symbol(
  'LMS_SEQUENTIAL_UNLOCKING_ENABLEMENT',
);

/**
 * Where an approved enablement of sequential unlocking is read from. The
 * future source is the signed release profile / ADR-007 operation catalogue
 * entry for the unlocking operations; neither exists today.
 */
export interface LmsSequentialUnlockingEnablementSource {
  isEnabled(tenantId: string, courseId: string | null): Promise<boolean>;
}

/**
 * The only source bound today: no approved enablement exists (no release
 * profile lists the unlocking operations and no owner decision enables them),
 * so sequential unlocking is disabled everywhere. There is deliberately no
 * environment variable, header or database switch that can flip this.
 */
@Injectable()
export class LmsNoApprovedSequentialUnlockingEnablement implements LmsSequentialUnlockingEnablementSource {
  isEnabled(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/**
 * FR-014: sequential unlocking MUST be separately enabled. Applied to every
 * unlocking route (graph save, unlock-state read, override) AHEAD of the
 * capability guard, so a disabled operation answers the single
 * disabled-operation response before any capability or domain read. Deny by
 * default: anything but an explicit approved enablement refuses.
 */
@Injectable()
export class LmsUnlockingEnablementGuard implements CanActivate {
  constructor(
    @Inject(LMS_SEQUENTIAL_UNLOCKING_ENABLEMENT)
    private readonly source: LmsSequentialUnlockingEnablementSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<
        RoleScopedRequest & { params?: Record<string, string | undefined> }
      >();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const courseId = req.params?.id ?? null;
    // A source failure propagates (and so also refuses); only an explicit
    // `true` admits the route.
    const enabled = await this.source.isEnabled(tenantId, courseId);
    if (enabled !== true) lmsFeature67OperationDisabled();
    return true;
  }
}
