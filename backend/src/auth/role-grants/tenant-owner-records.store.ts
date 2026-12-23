import { Injectable } from '@nestjs/common';
import type {
  TenantOwnerRecord,
  TenantOwnerRecordSource,
} from './authority-source.ports';
import type { RoleGrantClient } from './role-grant.resolver';

/**
 * Feature 30 FR-070: the live owner record of the asked tenant, read in the
 * caller's transaction. The tenant predicate is the only isolation here: the
 * backend bypasses RLS.
 */
@Injectable()
export class PrismaTenantOwnerRecords implements TenantOwnerRecordSource {
  async ownerOf(
    tenantId: string,
    tx: RoleGrantClient,
  ): Promise<TenantOwnerRecord | null> {
    const row = await tx.tenant_owner_records.findFirst({
      where: { tenant_id: tenantId, ended_at: null },
      select: {
        tenant_id: true,
        owner_person_id: true,
        recorded_at: true,
        ended_at: true,
      },
    });
    if (!row) return null;
    return {
      tenantId: row.tenant_id,
      ownerPersonId: row.owner_person_id,
      recordedAt: row.recorded_at,
      endedAt: row.ended_at,
    };
  }
}
