import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import type { InstitutionType } from './organization-institutions-taxonomy.constants';
import {
  auditSetup,
  semanticDigest,
} from './organization-institutions-scope.helper';

/** Sign-up words with one meaning. Any other records nothing. */
const FOUNDING_TYPES: ReadonlyMap<string, InstitutionType> = new Map([
  ['kindergarten', 'PRE_PRIMARY'],
  ['preschool', 'PRE_PRIMARY'],
  ['pre_primary', 'PRE_PRIMARY'],
  ['primary', 'PRIMARY'],
  ['secondary', 'SECONDARY'],
  ['college', 'COLLEGE'],
  ['university', 'UNIVERSITY'],
  ['vocational', 'TVET'],
]);

/**
 * IS-AC8: version 1 of a school's classification, written by the transaction
 * that makes the school at sign-up, from the school type chosen there.
 */
export async function recordFoundingClassification(
  tx: Prisma.TransactionClient,
  founding: {
    tenantId: string;
    organizationId: string;
    userId: string;
    schoolType: string;
  },
): Promise<void> {
  const institutionType = FOUNDING_TYPES.get(founding.schoolType);
  if (!institutionType) return;
  const { tenantId, organizationId, userId } = founding;
  const intentId = randomUUID();
  const row = await tx.institution_taxonomy_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: organizationId,
      version_no: 1,
      institution_type: institutionType,
      operation_id: CAP.TAXONOMY_APPEND,
      intent_id: intentId,
      intent_digest: semanticDigest('school founding', {
        organization_id: organizationId,
        institution_type: institutionType,
      }),
      idempotency_key: `school-founding:${organizationId}`,
      created_by: userId,
      source: 'school founding',
    },
  });
  await auditSetup(
    tx,
    { tenantId, organizationId, userId },
    'taxonomy.version.appended',
    'institution_taxonomy_version',
    row.id,
    { version_no: 1, institution_type: institutionType, source: row.source },
  );
}
