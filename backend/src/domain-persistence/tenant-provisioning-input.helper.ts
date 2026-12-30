import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  findPrivilegeInjection,
  PROVISIONING_TOPOLOGIES,
} from '../common/graph-domain-persistence-policy-helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';

/**
 * Feature 14 FR-013 input checks for POST /platform/tenants/provision, run by
 * the service before any read or write, so they hold
 * even when the route pipe is bypassed (internal callers, tests).
 *
 * 0467-R01 privilege injection: the body may carry only the DTO's own keys.
 * A role, owner, subject, tenant, grant or principal key is refused as
 * TENANT.PROVISION.PRIVILEGE_REJECTED; any other unknown key is an invalid
 * profile. Only writeProvisioningAggregate creates the bootstrap OWNER grant.
 *
 * 0105-R01 invalid profile: a missing or false legal_ack, a missing or
 * malformed country_code or institution_type, a missing institution name or
 * an unknown topology (organization shape) answers 422
 * TENANT.PROVISION.PROFILE_INVALID before any tenant write. Nothing is
 * guessed: no curriculum, trial or tier is derived. Because no intent row is
 * written for a refused request, a retry with valid input under the same
 * intent_id creates and resolves that same intent.
 *
 * Note: the global ValidationPipe refuses the same malformed bodies earlier
 * with 400 (its exceptionFactory is shared); the 422 here is the service
 * contract (open question on aligning the pipe status).
 */
export const PROVISION_ALLOWED_KEYS: readonly (keyof DomainPersistenceProvisionTenantDto)[] =
  [
    'owner_contact_email',
    'country_code',
    'institution_type',
    'institution_name',
    'legal_ack',
    'topology',
    'intent_id',
  ];

const PRIVILEGE_KEY =
  /(role|owner|subject|tenant|grant|principal|user_id|permission|capabilit|trial|curriculum)/i;

export function provisionProfileInvalid(field: string): DomainException {
  return new DomainException(
    ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
    'The provisioning profile is incomplete or invalid',
    { field },
  );
}

export function provisionPrivilegeRejected(): DomainException {
  return new DomainException(
    ErrorCode.TENANT_PROVISION_PRIVILEGE_REJECTED,
    'Provisioning input cannot select a role, owner, subject or tenant',
  );
}

function isText(value: unknown, pattern: RegExp): boolean {
  return typeof value === 'string' && pattern.test(value);
}

/** Refuse privilege injection, then an invalid profile. Never writes. */
export function assertProvisioningInput(
  dto: DomainPersistenceProvisionTenantDto,
): void {
  const body = dto as unknown as Record<string, unknown>;
  const extra = Object.keys(body).filter(
    (key) => !(PROVISION_ALLOWED_KEYS as readonly string[]).includes(key),
  );
  if (
    findPrivilegeInjection(body).length > 0 ||
    extra.some((key) => PRIVILEGE_KEY.test(key))
  ) {
    throw provisionPrivilegeRejected();
  }
  if (extra.length > 0) throw provisionProfileInvalid('unknown_field');
  if (
    !isText(body.owner_contact_email, /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/) ||
    (body.owner_contact_email as string).length > 254
  ) {
    throw provisionProfileInvalid('owner_contact_email');
  }
  if (body.legal_ack !== true) throw provisionProfileInvalid('legal_ack');
  if (!isText(body.country_code, /^[A-Z]{2}$/))
    throw provisionProfileInvalid('country_code');
  if (!isText(body.institution_type, /^[a-z][a-z0-9_]{1,49}$/)) {
    throw provisionProfileInvalid('institution_type');
  }
  const name =
    typeof body.institution_name === 'string'
      ? body.institution_name.trim()
      : '';
  if (name.length < 2 || name.length > 255)
    throw provisionProfileInvalid('institution_name');
  if (
    !(PROVISIONING_TOPOLOGIES as readonly unknown[]).includes(body.topology)
  ) {
    throw provisionProfileInvalid('topology');
  }
}
