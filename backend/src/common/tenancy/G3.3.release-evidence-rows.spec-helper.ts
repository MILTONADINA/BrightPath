/**
 * INV-TENANCY-099: rows of the release evidence routes (feature 80 FR-023.a,
 * FR-023.b). The real duty over a signed roster decides them; only the tables
 * are doubles. Control-plane data: no tenant or school is read or written.
 */
import { HttpException } from '@nestjs/common';
import * as proof from '../../auth/mfa-session-proof.helper';
import { verifyOperatorRoster } from '../../auth/role-grants/authority-operator-roster.helper';
import {
  memoryRosterMark,
  rosterFixture,
} from '../../auth/role-grants/authority-source.spec-helper';
import { SecurityKeysSupplyChainController } from '../../auth/security-keys-supply-chain.controller';
import { SecurityReleaseEvidenceService } from '../../auth/security-release-evidence.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { OperatorReleaseEvidenceProducerAuthority } from '../../security/release-evidence/operator-release-evidence-producer.authority';
import {
  RELEASE_EVIDENCE_READ_DUTY,
  RELEASE_EVIDENCE_RECORD_DUTY,
  ReleaseEvidenceDuty,
} from '../../security/release-evidence/release-evidence-duty';
import { ReleaseEvidenceListService } from '../../security/release-evidence/release-evidence-list.service';
import { ReleaseEvidenceController } from '../../security/release-evidence/release-evidence.controller';
import {
  ADMIN_A,
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import {
  IMPERSONATED,
  outcome,
  requireGuard,
  requireHandler,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const OPERATOR: Extra = {
  user: { sub: PRINCIPAL_A1, tenant_id: null, sessionId: SESSION_ID },
};

export const proveReleaseEvidenceDuty: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const handler = route.handler.name;
  const held = new Set([PRINCIPAL_A1]);
  let factor = true;
  const now = Date.now();
  const roster = rosterFixture({
    personId: PRINCIPAL_A1,
    capabilities: [RELEASE_EVIDENCE_RECORD_DUTY, RELEASE_EVIDENCE_READ_DUTY],
    entry: {
      effective_from: new Date(now - 60_000).toISOString(),
      expires_at: new Date(now + 600_000).toISOString(),
    },
    issuedAt: new Date(now - 60_000),
    expiresAt: new Date(now + 600_000),
  });
  const prisma = {
    profiles: {
      findFirst: ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === PRINCIPAL_A1
            ? { status: 'active', archived_at: null }
            : null,
        ),
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve({ tenant_id: where.id === ADMIN_A ? TENANT_A : null }),
      findMany: () =>
        Promise.resolve([
          { id: PRINCIPAL_A1, status: 'active', archived_at: null },
        ]),
    },
    access_grants: {
      findMany: () =>
        Promise.resolve(
          held.has(PRINCIPAL_A1)
            ? [
                {
                  id: 'g1',
                  principal_id: PRINCIPAL_A1,
                  effective_from: new Date(0),
                },
              ]
            : [],
        ),
    },
    platform_grant_revocations: { findMany: () => Promise.resolve([]) },
    release_evidence: { findMany: () => Promise.resolve([]) },
    release_profile_manifests: { findMany: () => Promise.resolve([]) },
  };
  // The order is recorded by a write; a read of the read duty needs it.
  const verified = verifyOperatorRoster(roster.current(), new Date())!;
  const marks = memoryRosterMark();
  await marks.raise(
    { sequence: verified.sequence, digest: verified.digest },
    undefined as never,
  );
  const duty = new ReleaseEvidenceDuty(
    prisma as never,
    { current: () => Promise.resolve(roster.current()) },
    marks,
  );
  const elevation = jest
    .spyOn(proof, 'loadSessionElevation')
    .mockImplementation(() =>
      Promise.resolve(factor ? ({ elevatedAtMs: Date.now() } as never) : null),
    );

  const lists = new ReleaseEvidenceListService(prisma as never, duty);
  const reader = new SecurityReleaseEvidenceService(prisma as never, duty);
  const authority = new OperatorReleaseEvidenceProducerAuthority(duty);
  let call: (req: never) => Promise<unknown>;
  if (handler === 'record') {
    requireHandler(route, ReleaseEvidenceController, 'record');
    call = async (req) => (await authority.authorise(req)) !== null;
  } else if (handler === 'releaseEvidence') {
    requireHandler(route, SecurityKeysSupplyChainController, 'releaseEvidence');
    call = async (req) => {
      // Past the duty the double has no artifact; that is the admission.
      try {
        await reader.latest(req, { surface: 'backend' });
      } catch (error) {
        if (error instanceof HttpException && error.getStatus() === 403)
          throw error;
      }
    };
  } else {
    requireHandler(
      route,
      ReleaseEvidenceController,
      'listRecords',
      'listReleases',
    );
    call = (req) =>
      handler === 'listRecords'
        ? lists.records(req, {})
        : lists.releases(req, {});
  }
  const decide = (extra: Extra = OPERATOR) =>
    outcome(() => call(sessionRequest(route, extra) as never));

  const actual: Record<string, string> = {
    positive: await decide(),
    impersonated: await decide(IMPERSONATED),
    schoolMember: await decide({
      user: { sub: ADMIN_A, tenant_id: TENANT_A, sessionId: SESSION_ID },
    }),
  };
  factor = false;
  actual.withoutFactor = await decide();
  factor = true;
  held.clear();
  actual.afterRevocation = await decide();
  elevation.mockRestore();
  const refused =
    handler === 'record' ? 'FALSE' : '403 SECURITY.CAPABILITY.DENIED';
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      impersonated: refused,
      schoolMember: refused,
      withoutFactor: '403 SECURITY.STEP_UP.REQUIRED',
      afterRevocation: refused,
    },
  };
};
