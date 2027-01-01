import { ForbiddenException } from '@nestjs/common';
import { ownerRefusal } from '../auth/role-grants/authority-source.rules.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { PrismaTenantOwnerRecords } from '../auth/role-grants/tenant-owner-records.store';
import {
  type InstitutionSetupCapability,
  TENANT_LEVEL_SETUP_CAPABILITIES,
} from '../common/capabilities/institution-model-setup.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type { Db, SetupActor } from './organization-institutions-scope.helper';

export const INSTITUTION_SETUP_AUTHORITY = Symbol(
  'INSTITUTION_SETUP_AUTHORITY',
);

/** May this actor do this set-up act, at this leaf (null: tenant level)? */
export interface InstitutionSetupAuthority {
  assert(
    actor: SetupActor,
    capability: InstitutionSetupCapability,
    organizationId: string | null,
    /** The writing transaction, when the answer is read again under a lock. */
    tx?: Db,
  ): Promise<void>;
}

/**
 * Stored authority only (P5-44). A tenant-level act is the live recorded
 * owner's; its step-up is taken by the route guard before any write. A leaf act
 * is the named school capability at exactly that school.
 */
export class StoredInstitutionSetupAuthority implements InstitutionSetupAuthority {
  constructor(private readonly prisma: PrismaService) {}

  async assert(
    actor: SetupActor,
    capability: InstitutionSetupCapability,
    organizationId: string | null,
    tx: Db = this.prisma,
  ): Promise<void> {
    const held = TENANT_LEVEL_SETUP_CAPABILITIES.includes(capability)
      ? await this.isRecordedOwner(actor)
      : await holdsCapability(
          actor.tenantId,
          organizationId ?? '',
          capability,
          actor.userId,
          new Date(),
          tx,
          actor.secondFactorProven === true,
        );
    if (!held) {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
  }

  private async isRecordedOwner(actor: SetupActor): Promise<boolean> {
    const record = await new PrismaTenantOwnerRecords(this.prisma).ownerOf(
      actor.tenantId,
    );
    // Given no step-up, only a live record of this person answers this.
    return (
      ownerRefusal(record, null, {
        tenantId: actor.tenantId,
        personId: actor.userId,
        capability: '',
        now: new Date(),
      }) === 'STEP_UP_REQUIRED'
    );
  }
}
