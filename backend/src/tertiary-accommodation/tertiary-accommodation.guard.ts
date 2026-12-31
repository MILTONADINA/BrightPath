import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { TertiaryAccommodationCapability } from '../common/capabilities/tertiary-accommodation.capabilities';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { TertiaryAccommodationGrants } from './tertiary-accommodation.grants';
import {
  EXAM_READ,
  EXAM_APPROVE,
  HOUSING_APPROVE,
  HOUSING_DRAFT,
  HOUSING_READ,
} from '../common/capabilities/tertiary-accommodation.capabilities';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';

export interface ExamRequest extends RoleScopedRequest {
  draftSchools?: string[];
  approvalSchools?: string[];
}

const CAPABILITY_KEY = 'tertiaryAccommodationCapability';

/** `exam-detail` and `housing-view` admit either grant of their own family. */
type Declared =
  TertiaryAccommodationCapability | 'exam-detail' | 'housing-view';

/** Declares the one capability an accommodation handler needs. */
export const RequiresAccommodationCapability = (capability: Declared) =>
  SetMetadata(CAPABILITY_KEY, capability);

/**
 * Feature 06 FR-017: the request scope becomes exactly the schools where the
 * declared capability is held. No role label is read; a handler that declares
 * no capability, and an impersonated request, are refused.
 */
@Injectable()
export class TertiaryAccommodationGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly grants: TertiaryAccommodationGrants,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const capability = this.reflector.getAllAndOverride<Declared | undefined>(
      CAPABILITY_KEY,
      [context.getHandler(), context.getClass()],
    );
    const req = context.switchToHttp().getRequest<ExamRequest>();
    const tenantId = requireTenantId(req.user?.tenant_id);
    const principalId = requestGrantPrincipalId(req);
    const snapshot = readSnapshot(req);
    const elevated =
      !!snapshot &&
      snapshot.subjectId === principalId &&
      snapshot.tenantId === tenantId &&
      snapshot.assurance === 'aal2' &&
      !snapshot.revoked &&
      snapshot.userActive &&
      snapshot.tenantActive;
    const held = (needed: TertiaryAccommodationCapability) =>
      this.grants.schoolsWith(tenantId, principalId, needed, elevated);
    let schools: string[] = [];
    if (
      capability === 'exam-detail' ||
      capability === EXAM_READ ||
      capability === EXAM_APPROVE
    ) {
      if (!elevated) {
        throw new ForbiddenException('A current second factor is required.');
      }
      req.draftSchools =
        capability === EXAM_APPROVE ? [] : await held(EXAM_READ);
      req.approvalSchools =
        capability === EXAM_READ ? [] : await held(EXAM_APPROVE);
      schools = [...new Set([...req.draftSchools, ...req.approvalSchools])];
    } else if (capability === 'housing-view') {
      // A holder of any of the three sees the lists; what it may change
      // stays with its own grant.
      const reads = await held(HOUSING_READ);
      const drafts = await held(HOUSING_DRAFT);
      const approves = await held(HOUSING_APPROVE);
      req.draftSchools = drafts;
      req.approvalSchools = approves;
      schools = [...new Set([...reads, ...drafts, ...approves])];
    } else if (capability) {
      schools = await held(capability);
    }
    if (schools.length === 0) {
      throw new ForbiddenException(
        'The accommodation capability for this operation is required.',
      );
    }
    req.organizationScope = { tenantWide: false, organizationIds: schools };
    return true;
  }
}
