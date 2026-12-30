/*
 * PENDING-MIGRATION-COVERAGE: privacy_incident_events @ 20261110124443_81_privacy_incident_register.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import {
  DeviceClaimStripInterceptor,
  type DeviceClaimRequest,
} from './interceptors/device-claim-strip.interceptor';
import {
  scrubCrashEventDeviceStatus,
  scrubLogInfoInPlace,
} from './logger/device-status-scrub.format';
import { CreateIncidentDto } from '../security-ops/dto/security-ops.dto';
import { reconcileAfterRestore } from '../backup/backup-effect-reconciliation.helper';
import {
  evaluateRecoveryRehearsal,
  evaluateReleaseSecurity,
  evaluateScanResult,
  findDeviceStatusFields,
  TRACKED_ITEMS,
} from './graph-security-operations-incidents-policy-helper';
import {
  HANDLER,
  NOW,
  STRANGER,
  privacyIncidentWorld,
} from '../security-ops/testing/privacy-incident-world';
import { refusalOf } from '../security-ops/testing/privacy-incident-refusal';

/**
 * BPB-SECURITY-OPERATIONS-INCIDENTS D5 acceptance: each scenario drives the
 * real interceptor, scrub format, restore reconciliation and register helper
 * (against the in-memory register tables), not the policy helper alone.
 */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: () => new BadRequestException('validation'),
});
const incidentBody = () => ({
  id: randomUUID(),
  incident_type: 'access',
  severity: 'low',
  title: 'Gate open',
  description: 'North gate left open',
  location: 'North gate',
});
async function throughInterceptor(req: DeviceClaimRequest) {
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  await lastValueFrom(
    new DeviceClaimStripInterceptor().intercept(ctx, {
      handle: () => of(null),
    }),
  );
  return req;
}
const scan = (target: string, patch: Record<string, unknown> = {}) =>
  evaluateScanResult(
    {
      scanner: 'zap',
      target,
      exitStatus: 0,
      exitSuppressed: false,
      reportExists: true,
      reportBytes: 512,
      parsedFindingCount: 0,
      scannedTargets: ['https://staging.example.test'],
      reportDigest: 'sha256:r',
      artifactDigest: 'sha256:a',
      ...patch,
    },
    { id: 'dast', origins: ['https://staging.example.test'] },
  );

describe('BPB-SECURITY-OPERATIONS-INCIDENTS acceptance', () => {
  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', async () => {
    let lookups = 0;
    const out = await reconcileAfterRestore(
      'tenant-1',
      new Date('2026-11-10T08:00:00.000Z'),
      [
        {
          operationId: 'finance.collect',
          idempotencyKey: 'k-1',
          committedAt: new Date('2026-11-10T09:00:00.000Z'),
          localState: 'INDETERMINATE',
        },
      ],
      {
        findByIdempotencyKeys: async () => {
          lookups += 1;
          return [
            {
              idempotencyKey: 'k-1',
              providerReference: 'p-1',
              status: 'SUCCEEDED',
            },
          ];
        },
      },
    );
    expect(lookups).toBe(1);
    expect(out.results[0]).toMatchObject({
      state: 'RECONCILED',
      providerReference: 'p-1',
      reissue: false,
    });
    const receipt = evaluateRecoveryRehearsal(
      {
        artifactDigest: 'sha256:a',
        recoveryClass: 'BACKUP_RESTORE',
        scenario: 'timeout-after-success',
        failureAt: new Date('2026-11-10T09:30:00Z'),
        lastRecoverablePointAt: new Date('2026-11-10T08:00:00Z'),
        serviceRestoredAt: new Date('2026-11-10T10:30:00Z'),
        recordedAt: new Date('2026-11-10T11:00:00Z'),
        effectsReconciled: out.results.length,
        effectsReissued: out.reissued,
        evidenceRef: 'evidence://1',
        realArtifact: true,
        signalRef: 'restore_duration_seconds',
        runbookRef: 'runbook://restore',
      },
      { rtoSeconds: 4 * 3600, rpoSeconds: 24 * 3600 },
      {
        artifactDigest: 'sha256:a',
        now: NOW,
        heartbeatAt: new Date('2026-11-10T06:00:00Z'),
      },
    );
    expect(receipt).toMatchObject({
      verdict: 'MET',
      measuredRtoSeconds: 3600,
      measuredRpoSeconds: 5400,
    });
  });

  it('BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery', async () => {
    const a = await throughInterceptor({
      body: { ...incidentBody(), rooted: true, role: undefined },
      headers: {},
    });
    const b = await throughInterceptor({
      body: { ...incidentBody(), rooted: false },
      headers: { 'x-device-rooted': 'false' },
    });
    expect(a.deviceRiskVerdict).toMatchObject({
      authorityEffect: 'NONE',
      recoveryAvailable: true,
      deny: false,
    });
    expect(b.deviceRiskVerdict).toEqual(a.deviceRiskVerdict);
    expect(Object.keys(b.body as object)).not.toContain('rooted');
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial', async () => {
    for (const claim of [
      { rooted: true },
      { rooted: false },
      { debug: true },
    ]) {
      const req = await throughInterceptor({
        body: { ...incidentBody(), ...claim },
        headers: {},
      });
      await expect(
        pipe.transform(req.body, { type: 'body', metatype: CreateIncidentDto }),
      ).resolves.toBeInstanceOf(CreateIncidentDto);
    }
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained', () => {
    const info: Record<string, unknown> = {
      message: 'ok',
      status: 201,
      rooted: 'CANARY',
      meta: { debugMode: 'CANARY' },
    };
    scrubLogInfoInPlace(info);
    const crash = scrubCrashEventDeviceStatus({
      exception: { values: [{ value: 'failed' }] },
      contexts: { os: { rooted: true } },
    });
    expect(JSON.stringify([info, crash])).not.toContain('CANARY');
    expect(findDeviceStatusFields([info, crash])).toEqual([]);
    expect(info.status).toBe(201);
    expect(crash.exception.values[0].value).toBe('failed');
  });

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    expect(scan('https://staging.example.test').verdict).toBe('PASSED');
    expect(scan('').verdict).toBe('FAILED');
    expect(
      scan('https://staging.example.test', { exitSuppressed: true }).verdict,
    ).toBe('FAILED');
    expect(
      scan('https://staging.example.test', { reportBytes: 0 }).verdict,
    ).toBe('FAILED');
    expect(scan('https://www.example.com').verdict).toBe('FAILED');
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const exception = {
      exceptionId: 'ex',
      decisionId: 'T',
      artifactDigest: 'sha256:a',
      profileId: 'P',
      ownerRef: 'o',
      ownerActive: true,
      expiresAt: null,
      recoveryProofRef: 'proof',
    };
    const input = {
      artifactDigest: 'sha256:a',
      profileId: 'P',
      decisions: [
        {
          decisionId: 'T',
          severity: 'CRITICAL' as const,
          kind: 'THREAT' as const,
          resolution: 'EXCEPTED' as const,
        },
      ],
      exceptions: [{ ...exception, recoveryProofRef: null }],
      controls: [{ controlId: 'c', mutationProofRef: 'm' }],
      signals: [{ signalId: 's', available: true }],
      recoveryPaths: [{ pathId: 'r', ownerRef: 'o', available: true }],
      scans: [scan('https://staging.example.test')],
      required: {
        controlIds: ['c'],
        signalIds: ['s'],
        recoveryPathIds: ['r'],
        scanners: ['zap'],
      },
      now: NOW,
    };
    expect(evaluateReleaseSecurity(input)).toMatchObject({
      verdict: 'BLOCKED',
      reasons: [{ code: 'exception_recovery_proof_missing', ref: 'ex' }],
    });
    expect(
      evaluateReleaseSecurity({ ...input, exceptions: [exception] }).verdict,
    ).toBe('ELIGIBLE');
    expect(
      evaluateReleaseSecurity({
        ...input,
        exceptions: [exception],
        artifactDigest: 'sha256:b',
      }).verdict,
    ).toBe('BLOCKED');
  });

  it('BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently', async () => {
    for (const left of TRACKED_ITEMS) {
      const w = await privacyIncidentWorld();
      await w.toCorrection([left]);
      const r = await refusalOf(
        w.helper.transition(
          HANDLER,
          w.id,
          { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
          'close',
          NOW,
        ),
      );
      expect(r.details?.unresolvedItems).toEqual([left]);
    }
    const w = await privacyIncidentWorld();
    await w.toCorrection();
    expect(
      await w.helper.transition(
        HANDLER,
        w.id,
        { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
        'close',
        NOW,
      ),
    ).toMatchObject({ state: 'CLOSED' });
  });

  it('BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline', async () => {
    const w = await privacyIncidentWorld();
    await w.step('TRIAGE');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    await w.step('ASSESSMENT', { evidence_digest: 'sha256:facts' });
    const v = await w.step('NOTIFICATION_DECISION');
    expect(v).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
    });
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) => e.evidence_digest === 'sha256:facts',
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused', async () => {
    const w = await privacyIncidentWorld();
    const r = await refusalOf(
      w.helper.transition(
        HANDLER,
        w.id,
        { intent_id: randomUUID(), to: 'NOTIFIED', baseVersion: 1 },
        'skip',
        NOW,
      ),
    );
    expect(r.code).toBe('PRIVACY_INCIDENT.TRANSITION.NOT_ALLOWED');
    expect(
      w.prisma.privacy_incident_events.rows.filter((e) => e.kind === 'REFUSAL'),
    ).toHaveLength(1);
  });

  it('BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access', async () => {
    const w = await privacyIncidentWorld();
    expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineState: 'UNDECIDED',
      open: true,
    });
    expect((await refusalOf(w.helper.get(STRANGER, w.id, NOW))).code).toBe(
      'RESOURCE.NOT_FOUND',
    );
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; this file's fixtures model them
  // before deployment, so the deployment-catalog gate requires this label.
  const pendingSchema = () =>
    readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(pendingSchema()).toMatch(/^model privacy_incident_events \{/m);
  });
});
