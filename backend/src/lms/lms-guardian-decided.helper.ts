import { PrismaService } from '../prisma/prisma.service';
import {
  activeDecision,
  receiptTarget,
} from './access-grants/decision-receipt';
import { guardianChain } from './access-grants/guardian-context';

export interface DecidedGuardianTerms {
  projection: 'summary' | 'content';
  publicationVersion: unknown;
  releaseProfileVersion: unknown;
}

interface GrantRow {
  id: string;
  organization_id: string;
  material_id: string;
  student_id: string;
  guardian_user_id: string;
  purpose: string;
}

const chainOf = (grant: GrantRow): string =>
  guardianChain({
    materialId: grant.material_id,
    studentId: grant.student_id,
    guardianUserId: grant.guardian_user_id,
    purpose: grant.purpose,
    projection: 'summary',
    publicationVersion: 0,
    releaseProfileVersion: '',
  });

function terms(request: string): DecidedGuardianTerms {
  const target = receiptTarget(request);
  const read = (key: string): unknown =>
    typeof target === 'object' && target !== null
      ? Reflect.get(target, key)
      : undefined;
  return {
    projection: read('projection') === 'content' ? 'content' : 'summary',
    publicationVersion: read('publicationVersion'),
    releaseProfileVersion: read('releaseProfileVersion'),
  };
}

/**
 * What the governed ledger says about each grant row it manages (FR-003: the
 * ledger replaces the stored row, it never widens it). A grant maps to its
 * decided terms when the latest decision of its chain is approved, in effect
 * and about that row, and to null otherwise. A grant no decision manages is
 * absent: how such a row is retired is an owner decision.
 */
export async function decidedGuardianTerms(
  prisma: PrismaService,
  tenantId: string,
  grants: GrantRow[],
  now: Date,
): Promise<Map<string, DecidedGuardianTerms | null>> {
  const latest = await prisma.lms_guardian_grant_decisions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: {
        in: [...new Set(grants.map((g) => g.organization_id))],
      },
      chain_id: { in: [...new Set(grants.map(chainOf))] },
    },
    orderBy: { version_no: 'desc' },
    distinct: ['organization_id', 'chain_id'],
    // One row per chain, and there are no more chains than grants.
    take: grants.length,
  });
  const byChain = new Map(
    latest.map((row) => [`${row.organization_id}\n${row.chain_id}`, row]),
  );
  const decided = new Map<string, DecidedGuardianTerms | null>();
  for (const grant of grants) {
    const row = byChain.get(`${grant.organization_id}\n${chainOf(grant)}`);
    if (!row) continue;
    decided.set(
      grant.id,
      activeDecision(row, now) && row.record_ref === grant.id
        ? terms(row.request)
        : null,
    );
  }
  return decided;
}
