import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SchoolRecordFamily } from './school-record.types';

/** Readers accept the service or a transaction client. */
export type SchoolRecordReadClient = Pick<
  PrismaService,
  'school_record_versions'
>;

export interface InForceQuery {
  tenantId: string;
  family: SchoolRecordFamily;
  /** Omitted only by a reader that is itself tenant-wide today. */
  schoolIds?: readonly string[];
  recordKey?: Prisma.StringFilter;
  at?: Date;
}

/**
 * SR-004: the version in force per school and record key at `at`: the highest
 * published version whose `effective_from` and publication are not later.
 * Ending versions are returned too, so a caller can tell "ended" from "never
 * governed". A real client always has the delegate; an absent one means no
 * governed record exists, so the caller behaves as it did before.
 */
export async function inForceRecords(
  prisma: SchoolRecordReadClient,
  query: InForceQuery,
) {
  const versions = prisma.school_record_versions;
  if (!versions) return [];
  const at = query.at ?? new Date();
  const rows = await versions.findMany({
    where: {
      tenant_id: query.tenantId,
      family: query.family,
      ...(query.schoolIds && {
        organization_id: { in: [...query.schoolIds] },
      }),
      ...(query.recordKey && { record_key: query.recordKey }),
      effective_from: { lte: at },
      publication: { is: { published_at: { lte: at } } },
    },
    orderBy: [
      { organization_id: 'asc' },
      { record_key: 'asc' },
      { version_no: 'desc' },
    ],
  });
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    const key = `${row.organization_id}|${row.record_key}`;
    const held = latest.get(key);
    if (!held || row.version_no > held.version_no) latest.set(key, row);
  }
  return [...latest.values()];
}

/** A payload string; anything else reads as empty and matches no id. */
export function textOf(value: Prisma.JsonValue | undefined): string {
  return typeof value === 'string' ? value : '';
}

/** A version payload as an object; anything else reads as empty. */
export function payloadOf(value: Prisma.JsonValue): Prisma.JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value
    : {};
}
