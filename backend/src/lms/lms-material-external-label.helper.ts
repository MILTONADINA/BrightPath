import {
  externalResourceState,
  type ExternalResourceState,
} from './lms-content.helper';
import { PrismaService } from '../prisma/prisma.service';
import { loadExternalRegistry } from './lms-content-config.helper';

interface LabelRow {
  id: string;
  organization_id: string;
  external_url: string | null;
}

/**
 * US-66.4 read side: label each stored external link against its OWN school's
 * approved registry. A destination that is no longer approved, failed its link
 * check or lost an approval reads as unavailable with the approved alternative;
 * nothing is ever fetched and a domain alone is never reported safe.
 */
export async function externalLabelsFor(
  prisma: Pick<PrismaService, 'lms_external_resource_registry'>,
  tenantId: string,
  rows: readonly LabelRow[],
): Promise<Map<string, ExternalResourceState>> {
  const labelled = rows.filter((row) => row.external_url != null);
  const schools = [...new Set(labelled.map((row) => row.organization_id))];
  const registries = new Map(
    await Promise.all(
      schools.map(
        async (school) =>
          [
            school,
            await loadExternalRegistry(prisma, tenantId, school),
          ] as const,
      ),
    ),
  );
  return new Map(
    labelled.map((row) => [
      row.id,
      externalResourceState(
        row.external_url,
        registries.get(row.organization_id) ?? [],
      ),
    ]),
  );
}
