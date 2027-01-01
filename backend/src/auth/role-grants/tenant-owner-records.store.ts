import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TenantOwnerRecord,
  TenantOwnerRecordSource,
} from './authority-source.ports';

/**
 * Feature 30 FR-074: the live owner record of the asked tenant. The tenant
 * predicate is the only isolation here: the backend bypasses RLS. The record
 * is written once and never changed, so it is read outside the caller's
 * transaction.
 */
@Injectable()
export class PrismaTenantOwnerRecords implements TenantOwnerRecordSource {
  constructor(private readonly prisma: PrismaService) {}

  async ownerOf(
    tenantId: string,
    tx?: unknown,
  ): Promise<TenantOwnerRecord | null> {
    const row = await (
      (tx as Pick<PrismaService, 'tenant_owner_records'> | undefined) ??
      this.prisma
    ).tenant_owner_records.findFirst({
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
