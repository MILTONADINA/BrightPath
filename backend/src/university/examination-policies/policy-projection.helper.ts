import type { Prisma } from '@prisma/client';
import { policyValues, type PolicyFamily } from './policy-values.helper';

type Db = Prisma.TransactionClient;
interface Publication {
  id: string;
  tenant_id: string;
  organization_id: string;
  programme_id: string;
  revision: number;
  valid_from: Date;
  valid_to: Date | null;
}

/** Append only. Existing policy values and historical evaluations are never rewritten. */
export async function appendPolicyProjection(
  tx: Db,
  row: Publication,
  family: PolicyFamily,
  payload: unknown,
) {
  const values = policyValues(family, payload);
  const scope = {
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    programme_id: row.programme_id,
  };
  const common = {
    ...scope,
    id: row.id,
    valid_from: row.valid_from,
    valid_to: row.valid_to,
  };
  switch (values.family) {
    case 'decision_vocabularies':
      return tx.decision_vocabularies.create({
        data: { ...common, version: row.id, labels: values.labels },
      });
    case 'examiner_rules': {
      const latest = await tx.examiner_rules.findFirst({
        where: scope,
        orderBy: { version: 'desc' },
      });
      return tx.examiner_rules.create({
        data: {
          ...common,
          version: (latest?.version ?? 0) + 1,
          external_examiner_required: values.external_examiner_required,
          viva_required: values.viva_required,
        },
      });
    }
    case 'supervision_rules': {
      const latest = await tx.supervision_rules.findFirst({
        where: scope,
        orderBy: { version: 'desc' },
      });
      return tx.supervision_rules.create({
        data: {
          ...common,
          version: (latest?.version ?? 0) + 1,
          qualifications: values.qualifications,
          capacity: values.capacity,
          co_supervisor_allowed: values.co_supervisor_allowed,
          requires_proposal_review: values.requires_proposal_review,
        },
      });
    }
    case 'capstone_rules': {
      // Explicit non-capstone classification is retained in the publication, not inferred from absence.
      if (values.classification === 'non_capstone') return null;
      const latest = await tx.capstone_rules.findFirst({
        where: scope,
        orderBy: { version: 'desc' },
      });
      return tx.capstone_rules.create({
        data: {
          ...common,
          version: (latest?.version ?? 0) + 1,
          duration_days: values.duration_days,
          examiner_requirement: values.examiner_requirement,
          required_authorities: values.required_authorities,
          award_includes_assessment: values.award_includes_assessment,
        },
      });
    }
  }
}
