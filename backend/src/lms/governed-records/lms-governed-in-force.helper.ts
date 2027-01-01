import type { Prisma } from '@prisma/client';
import { OFFLINE_QUIZ_PROOF_KINDS } from '../../common/graph-lms-offline-experience-policy-helper';
import type { GovernedRow } from './lms-governed-records.contract';

type Client = Pick<Prisma.TransactionClient, 'lms_governed_records'>;

/** The latest published record of one chain: the version in force. */
export async function headRecord(
  client: Client,
  tenantId: string,
  organizationId: string,
  family: string,
  chainId: string,
): Promise<GovernedRow | null> {
  return client.lms_governed_records.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      family,
      chain_id: chainId,
      stage: 'published',
    },
    orderBy: { version_no: 'desc' },
  });
}

/**
 * A plan made by a publication runs only while that publication is in force. A
 * plan with no publication keeps the executor's own approval checks.
 */
export async function retentionPlanSuperseded(
  client: Client,
  tenantId: string,
  organizationId: string,
  planId: string,
): Promise<boolean> {
  const made: GovernedRow | null = await client.lms_governed_records.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      family: 'discussion_retention',
      stage: 'published',
      record_ref: planId,
    },
  });
  if (!made) return false;
  const head = await headRecord(
    client,
    tenantId,
    organizationId,
    'discussion_retention',
    made.chain_id,
  );
  return head?.id !== made.id;
}

/** Proof kinds whose record in force says recorded, for this school and profile. */
export async function quizProofKindsInForce(
  client: Client,
  tenantId: string,
  organizationId: string,
  profileId: string,
): Promise<string[]> {
  const heads = await Promise.all(
    OFFLINE_QUIZ_PROOF_KINDS.map(async (kind) => {
      const head = await headRecord(
        client,
        tenantId,
        organizationId,
        'offline_quiz_proof',
        `${profileId}:${kind}`,
      );
      return head?.action === 'record' ? kind : null;
    }),
  );
  return heads.filter((kind) => kind !== null);
}
