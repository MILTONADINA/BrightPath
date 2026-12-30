import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SUPPORTED_PROVISIONING_TOPOLOGIES } from '../common/graph-domain-persistence-policy-helper';
import { requestDigest } from './domain-persistence-identity.helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { bootstrapOwnerHash } from './tenant-provisioning-owner-invitation.helper';

/** The identity one provisioning intent is compared by. */
export function provisioningRequest(dto: DomainPersistenceProvisionTenantDto) {
  const subjectHash = bootstrapOwnerHash(dto.owner_contact_email);
  const digest = requestDigest({
    country_code: dto.country_code,
    institution_type: dto.institution_type,
    institution_name: dto.institution_name,
    legal_ack: dto.legal_ack,
    topology: dto.topology,
    subjectHash,
  });
  return { subjectHash, digest };
}

export function assertProvisioningTopology(
  dto: DomainPersistenceProvisionTenantDto,
): void {
  if (!SUPPORTED_PROVISIONING_TOPOLOGIES.includes(dto.topology)) {
    throw new DomainException(
      ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
      'Only the standalone topology can be provisioned',
    );
  }
}
