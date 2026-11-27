import { HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AUDIT_REDACTION_POLICY_VERSION,
  auditManifestIntact,
  buildAuditExportManifest,
  verifyAuditChain,
  type AuditChainVerifyOptions,
} from './graph-security-audit-policy-helper';
import {
  TEST_TENANT,
  buildTestChain,
  testCheckpoint,
  testSign,
  testVerify,
} from './graph-security-audit-test-chain.spec-helper';
import { AuditDisclosureGuard } from '../audit/audit-disclosure.guard';
import { resolveSecurityAuditActor } from '../audit/security-audit-actor.helper';
import { SECURITY_AUDIT_CAPABILITIES } from './capabilities/security-audit.capabilities';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 78 D5 acceptance (US-78.1, US-78.2). The live store, the export
 * artifact and a restored copy are modelled as the same chained rows; the
 * independently held checkpoint is the external twin.
 */
describe('security audit acceptance', () => {
  it('BP-AUDIT-EXPORT-AC-001 Audit evidence snapshot verifies integrity and detects alteration or truncation across restore', () => {
    const live = buildTestChain(8);
    const checkpoint = testCheckpoint(live);
    // Stable cohort: a fact appended after capture is not part of the export.
    const cohort = live.slice(0, 8);
    const appendedLater = buildTestChain(9)[8];
    expect(cohort).not.toContainEqual(appendedLater);
    const manifest = buildAuditExportManifest(
      {
        snapshot_id: 'snap-acc',
        chain_scope: TEST_TENANT,
        tenant_id: TEST_TENANT,
        organization_id: null,
        purpose: 'RETENTION',
        window_start: '2026-11-01T00:00:00.000Z',
        window_end: '2026-11-02T00:00:00.000Z',
        upper_sequence: 8,
        policy_version: AUDIT_REDACTION_POLICY_VERSION,
        first_sequence: 1,
        last_sequence: 8,
        first_prev_hash: cohort[0].prev_hash,
        head_hash: cohort[7].event_hash,
        fact_count: 8,
        declared_total: 8,
        checkpoint: {
          id: checkpoint.id,
          through_sequence: 8,
          head_hash: checkpoint.head_hash,
        },
        created_at: '2026-11-10T00:00:00.000Z',
      },
      testSign,
    );
    const artifact: AuditChainVerifyOptions = {
      chainScope: TEST_TENANT,
      mode: 'ARTIFACT',
      expectedFirstSequence: 1,
      expectedLastSequence: manifest.last_sequence ?? undefined,
      expectedHeadHash: manifest.head_hash ?? undefined,
      checkpoint,
      verifySignature: testVerify,
    };
    expect(auditManifestIntact(manifest, testVerify)).toBe(true);
    expect(verifyAuditChain(cohort, artifact).status).toBe('VERIFIED');
    // Restore from backup: the same rows verify against the independent checkpoint.
    const restored = JSON.parse(JSON.stringify(live));
    expect(
      verifyAuditChain(restored, { ...artifact, mode: 'LIVE' }).status,
    ).toBe('VERIFIED');
    // Alteration and truncation after the restore name the first break.
    restored[4].action = 'DELETE';
    expect(
      verifyAuditChain(restored, { ...artifact, mode: 'LIVE' }),
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'MUTATION',
      sequence: 5,
    });
    expect(
      verifyAuditChain(live.slice(0, 6), {
        ...artifact,
        mode: 'LIVE',
        expectedLastSequence: undefined,
        expectedHeadHash: undefined,
      }),
    ).toMatchObject({
      status: 'BROKEN',
      break_class: 'ROLLBACK',
      sequence: 7,
    });
    expect(verifyAuditChain(live.slice(0, 6), artifact)).toMatchObject({
      break_class: 'TRUNCATION_TAIL',
      sequence: 7,
    });
    expect(manifest.completeness).toBe('COMPLETE');
    expect(manifest.client_telemetry).toBe('EXCLUDED');
  });

  it('BP-BLUEPRINT-0432-R02-AC-001 A mutated audit event is detected and unauthorized support read and export are denied without leakage', async () => {
    const live = buildTestChain(4);
    live[1] = { ...live[1], resource_type: 'student_medical' };
    expect(
      verifyAuditChain(live, {
        chainScope: TEST_TENANT,
        mode: 'LIVE',
        expectedFirstSequence: 1,
        verifySignature: testVerify,
      }),
    ).toMatchObject({ status: 'BROKEN', break_class: 'MUTATION', sequence: 2 });

    const prisma = {
      audit_exceptional_grants: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      audit_disclosure_receipts: {
        create: jest.fn().mockResolvedValue({ id: 'r' }),
      },
    };
    const support = {
      user: {
        sub: 'ops-1',
        tenant_id: TEST_TENANT,
        impersonationSessionId: 'imp',
      },
      userRoles: ['admin'],
      headers: {},
    };
    const guard = new AuditDisclosureGuard(
      {
        getAllAndOverride: () => ({
          route: 'GET /security/audit-logs',
          scope: 'tenant',
        }),
      } as unknown as Reflector,
      prisma as unknown as PrismaService,
      { holds: () => true },
    );
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => support }),
    } as never;
    const errors = [
      await guard.canActivate(ctx).catch((e: unknown) => e),
      await resolveSecurityAuditActor(
        prisma as unknown as PrismaService,
        { holds: () => true },
        support,
        {
          operation: 'EXPORT',
          capability: SECURITY_AUDIT_CAPABILITIES.EXPORT,
          requestedTenantId: TEST_TENANT,
          route: 'POST /audit-logs/exports',
        },
      ).catch((e: unknown) => e),
    ];
    for (const err of errors) {
      expect(err).toBeInstanceOf(HttpException);
      const text = JSON.stringify((err as HttpException).getResponse());
      expect(text).toContain('AUDIT.EXPORT.NOT_AUTHORIZED');
      expect(text).not.toMatch(/student_medical|11111111|ops-1|count/);
    }
    const receipts = prisma.audit_disclosure_receipts.create.mock.calls.map(
      (c) => c[0].data,
    );
    expect(
      receipts.every((r) => r.kind === 'DENIED' && r.actor_kind === 'SUPPORT'),
    ).toBe(true);
  });
});
