import { DomainPersistenceProvisionResultView } from './dto/domain-persistence-provision.dto';
import { DomainPersistenceTenantLifecycleView } from './dto/domain-persistence-lifecycle.dto';

/** Swagger decorator arguments of TenantPlatformLifecycleController. */
export const PROVISION_OP = {
  summary:
    'Provision one standalone tenant aggregate with a pending bootstrap-owner invitation (idempotent by intent_id; the owner subject is bound only at acceptance)',
};
export const PROVISION_CREATED = { type: DomainPersistenceProvisionResultView };
export const PROVISION_CONFLICT = {
  description: 'Owner contact or intent conflict, or the tenant is archived',
};
export const PROVISION_UNPROCESSABLE = { description: 'Invalid profile input' };
export const STATUS_OP = {
  summary: 'Read a provisioning intent state and recovery hint',
};
export const STATUS_OK = { type: DomainPersistenceProvisionResultView };
export const STATUS_NOT_FOUND = {
  description: 'Unknown intent or not disclosed to this caller',
};
export const ARCHIVE_OP = {
  summary: 'Archive an inactive tenant (reversible; deletes nothing)',
};
export const ARCHIVE_OK = { type: DomainPersistenceTenantLifecycleView };
export const ARCHIVE_NOT_FOUND = { description: 'Tenant not found' };
export const ARCHIVE_CONFLICT = {
  description:
    'Forbidden or undecided lifecycle edge (TENANT.LIFECYCLE.EDGE_FORBIDDEN)',
};
export const RESTORE_OP = {
  summary: 'Restore an archived tenant with identity, scope and history intact',
};
export const RESTORE_OK = { type: DomainPersistenceTenantLifecycleView };
export const RESTORE_NOT_FOUND = { description: 'Tenant not found' };
export const RESTORE_CONFLICT = { description: 'Tenant is not archived' };
