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
import {
  evaluateDeviceSignal,
  evaluateReleaseSecurity,
  evaluateScanResult,
  findDeviceStatusFields,
  TRACKED_ITEMS,
} from './graph-security-operations-incidents-policy-helper';
import {
  AUTHORITY,
  HANDLER,
  NOW,
  STRANGER,
  privacyIncidentWorld,
} from '../security-ops/testing/privacy-incident-world';
import { refusalOf } from '../security-ops/testing/privacy-incident-refusal';

/** Feature 81 rows US-81.2 to US-81.6: each title carries its row label and one requirement id. */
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
async function strip(req: DeviceClaimRequest) {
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
const validate = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: CreateIncidentDto });
const policy = {
  policyId: 'device-risk',
  policyVersion: '1',
  responseRef: 'profile://device-risk/step-up',
  falsePositivePath: 'support://false-positive',
  recovery: 'accessible-identity-recovery',
};
const ORIGIN = 'https://staging.example.test';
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
      scannedTargets: [ORIGIN],
      reportDigest: 'sha256:r',
      artifactDigest: 'sha256:a',
      ...patch,
    },
    { id: 'dast', origins: [ORIGIN] },
  );
const exceptionOk = {
  exceptionId: 'ex',
  decisionId: 'T',
  artifactDigest: 'sha256:a',
  profileId: 'P',
  ownerRef: 'o',
  ownerActive: true,
  expiresAt: null,
  recoveryProofRef: 'proof',
};
const release = (exceptions: unknown[], over: Record<string, unknown> = {}) =>
  evaluateReleaseSecurity({
    artifactDigest: 'sha256:a',
    profileId: 'P',
    decisions: [
      {
        decisionId: 'T',
        severity: 'CRITICAL',
        kind: 'THREAT',
        resolution: 'EXCEPTED',
      },
    ],
    exceptions,
    controls: [{ controlId: 'c', mutationProofRef: 'm' }],
    signals: [{ signalId: 's', available: true }],
    recoveryPaths: [{ pathId: 'r', ownerRef: 'o', available: true }],
    scans: [scan(ORIGIN)],
    required: {
      controlIds: ['c'],
      signalIds: ['s'],
      recoveryPathIds: ['r'],
      scanners: ['zap'],
    },
    now: NOW,
    ...over,
  } as never);
const close = (w: Awaited<ReturnType<typeof privacyIncidentWorld>>) =>
  w.helper.transition(
    HANDLER,
    w.id,
    { intent_id: randomUUID(), to: 'CLOSED', baseVersion: w.version() },
    'close',
    NOW,
  );
const toDecision = async (
  w: Awaited<ReturnType<typeof privacyIncidentWorld>>,
) => {
  await w.step('TRIAGE');
  await w.step('CONTAINMENT');
  await w.step('EVIDENCE');
  await w.step('ASSESSMENT', { evidence_digest: 'sha256:facts' });
  return w.step('NOTIFICATION_DECISION');
};

describe('feature 81 US-81.2 device-risk signals are untrusted inputs', () => {
  it('BP-BLUEPRINT-0437-001 US-81.2: a rooted or not-rooted claim leaves the request body and header outcome identical to no claim', async () => {
    const plain = await strip({ body: incidentBody(), headers: {} });
    const base = { ...(plain.body as object) };
    for (const claim of [true, false]) {
      const req = await strip({
        body: { ...base, rooted: claim },
        headers: { 'x-device-rooted': String(claim) },
      });
      expect(req.body).toEqual(base);
      expect(req.headers).not.toHaveProperty('x-device-rooted');
      expect(req.deviceRiskVerdict).toEqual(plain.deviceRiskVerdict);
      await expect(validate(req.body)).resolves.toBeInstanceOf(
        CreateIncidentDto,
      );
    }
  });

  it('BP-BLUEPRINT-0437-AC-001 US-81.2: forged claims create no privilege and the accessible recovery path is still offered', async () => {
    const a = await strip({
      body: { ...incidentBody(), rooted: true },
      headers: {},
    });
    const b = await strip({
      body: { ...incidentBody(), rooted: false },
      headers: {},
    });
    for (const r of [a, b]) {
      expect(r.deviceRiskVerdict).toMatchObject({
        authorityEffect: 'NONE',
        recoveryAvailable: true,
        deny: false,
      });
      expect(Object.keys(r.body as object)).not.toContain('rooted');
    }
    expect(b.deviceRiskVerdict).toEqual(a.deviceRiskVerdict);
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-001 US-81.2: rooted, not-rooted and debug never deny, and a policy response records id, version, false-positive path and recovery', async () => {
    for (const claim of [
      { rooted: true },
      { rooted: false },
      { debug: true },
    ]) {
      const req = await strip({
        body: { ...incidentBody(), ...claim },
        headers: {},
      });
      await expect(validate(req.body)).resolves.toBeInstanceOf(
        CreateIncidentDto,
      );
      expect(req.deviceRiskVerdict?.deny).toBe(false);
      const withPolicy = evaluateDeviceSignal(claim, policy);
      const risky = Object.values(claim)[0] === true;
      expect(withPolicy).toMatchObject({
        deny: false,
        recoveryAvailable: true,
        response: risky ? { ...policy } : null,
      });
      expect(
        evaluateDeviceSignal(claim, { ...policy, falsePositivePath: '' }),
      ).toMatchObject({
        response: null,
        policyRefusal: risky ? 'policy_incomplete' : null,
        deny: false,
      });
    }
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 US-81.2: canary device-status fields are scrubbed from logs and crash payloads while the outcome stays truthful', () => {
    const info: Record<string, unknown> = {
      message: 'failed',
      status: 500,
      rooted: 'CANARY',
      meta: { debugMode: 'CANARY', isJailbroken: 'CANARY' },
    };
    scrubLogInfoInPlace(info);
    const crash = scrubCrashEventDeviceStatus({
      exception: { values: [{ value: 'boom' }] },
      contexts: { device: { simulator: 'CANARY' }, os: { rooted: 'CANARY' } },
    });
    expect(JSON.stringify([info, crash])).not.toContain('CANARY');
    expect(findDeviceStatusFields([info, crash])).toEqual([]);
    expect([
      info.status,
      info.message,
      crash.exception.values[0].value,
    ]).toEqual([500, 'failed', 'boom']);
    expect(evaluateDeviceSignal({ rooted: 'CANARY' }, null)).toMatchObject({
      emit: false,
      persist: false,
    });
  });
});

describe('feature 81 US-81.3 security verification cannot go green on nothing', () => {
  it('BP-BLUEPRINT-0438-001 US-81.3: a scan with an empty target or a suppressed exit is FAILED although a report file exists', () => {
    expect(scan(ORIGIN).verdict).toBe('PASSED');
    for (const patch of [
      { target: '' },
      { target: undefined },
      { exitSuppressed: true },
      { exitStatus: null },
      { reportBytes: 0 },
    ]) {
      const v = scan(ORIGIN, patch);
      expect(v.verdict).toBe('FAILED');
      expect(v.reasons.length).toBeGreaterThan(0);
    }
  });

  it('BP-BLUEPRINT-0438-AC-001 US-81.3: an existing report cannot rescue a failed verdict and a non-allowlisted origin is FAILED', () => {
    const v = scan('', { reportExists: true, reportBytes: 9999 });
    expect(v).toMatchObject({ verdict: 'FAILED' });
    expect(v.reasons).toContain('missing_target');
    expect(
      scan('https://www.example.com', {
        scannedTargets: ['https://www.example.com'],
      }).reasons,
    ).toContain('target_not_allowlisted');
    expect(
      evaluateScanResult(
        {
          scanner: 'zap',
          target: ORIGIN,
          exitStatus: 0,
          exitSuppressed: false,
          reportExists: true,
          reportBytes: 5,
          parsedFindingCount: 0,
          scannedTargets: [ORIGIN],
          reportDigest: 'r',
          artifactDigest: 'a',
        },
        null,
      ).verdict,
    ).toBe('FAILED');
  });
});

describe('feature 81 US-81.4 release blocked by unowned critical threat exceptions', () => {
  it('BP-BLUEPRINT-0440-001 US-81.4: a critical exception without owner or recovery proof BLOCKS, naming the exception', () => {
    expect(release([{ ...exceptionOk, ownerRef: null }])).toMatchObject({
      verdict: 'BLOCKED',
      reasons: [{ code: 'exception_unowned', ref: 'ex' }],
    });
    expect(release([{ ...exceptionOk, recoveryProofRef: null }])).toMatchObject(
      {
        verdict: 'BLOCKED',
        reasons: [{ code: 'exception_recovery_proof_missing', ref: 'ex' }],
      },
    );
    expect(release([{ ...exceptionOk, ownerActive: false }]).verdict).toBe(
      'BLOCKED',
    );
  });

  it('BP-BLUEPRINT-0440-AC-001 US-81.4: restoring owner and proof flips the verdict only for that digest and profile', () => {
    expect(release([{ ...exceptionOk, recoveryProofRef: null }]).verdict).toBe(
      'BLOCKED',
    );
    expect(release([exceptionOk])).toMatchObject({
      verdict: 'ELIGIBLE',
      artifactDigest: 'sha256:a',
      profileId: 'P',
    });
    expect(release([exceptionOk], { artifactDigest: 'sha256:b' }).verdict).toBe(
      'BLOCKED',
    );
    expect(release([exceptionOk], { profileId: 'Q' }).verdict).toBe('BLOCKED');
  });
});

describe('feature 81 US-81.5 one suspected incident through evidence, scope and an authority decision', () => {
  it('BP-BLUEPRINT-0439-AC-001 US-81.5: uncertain harm with no jurisdiction policy retains facts and routes to the authority with deadline basis UNDECIDED', async () => {
    const w = await privacyIncidentWorld();
    const v = await toDecision(w);
    expect(v).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      deadlineState: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
      scopeUncertain: true,
    });
    expect(JSON.stringify(v)).not.toMatch(/\b(72|30)\b/);
    expect(
      w.prisma.privacy_incident_events.rows.some(
        (e) => e.evidence_digest === 'sha256:facts',
      ),
    ).toBe(true);
    expect((await refusalOf(w.step('NOTIFIED'))).details?.refusal).toBe(
      'AUTHORITY_DECISION_PENDING',
    );
  });

  it('BP-BLUEPRINT-0490-AC-001 US-81.5: report straight to notified is refused TRANSITION_NOT_ALLOWED and the refusal is audited', async () => {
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
    expect(r.details?.refusal).toBe('TRANSITION_NOT_ALLOWED');
    const audit = w.prisma.privacy_incident_events.rows.filter(
      (e) => e.kind === 'REFUSAL' && e.to_state === 'NOTIFIED',
    );
    expect(audit).toHaveLength(1);
    expect((await w.helper.get(HANDLER, w.id, NOW)).state).toBe('REPORTED');
    for (const to of ['ASSESSMENT', 'EVIDENCE', 'RECOVERY'] as const) {
      expect(
        (
          await refusalOf(
            w.helper.transition(
              HANDLER,
              w.id,
              { intent_id: randomUUID(), to, baseVersion: 1 },
              `s-${to}`,
              NOW,
            ),
          )
        ).details?.refusal,
      ).toBe('TRANSITION_NOT_ALLOWED');
    }
  });

  it('BP-INCIDENT-MANAGE-001 US-81.5: an incident moves only one distinct state at a time and notified needs a recorded authority decision', async () => {
    const w = await privacyIncidentWorld();
    expect((await w.step('TRIAGE')).state).toBe('TRIAGE');
    expect(
      (
        await refusalOf(
          w.helper.transition(
            HANDLER,
            w.id,
            {
              intent_id: randomUUID(),
              to: 'EVIDENCE',
              baseVersion: w.version(),
            },
            'skip-e',
            NOW,
          ),
        )
      ).details?.refusal,
    ).toBe('TRANSITION_NOT_ALLOWED');
    await w.step('CONTAINMENT');
    await w.step('EVIDENCE');
    await w.step('ASSESSMENT', { evidence_digest: 'sha256:e' });
    await w.step('NOTIFICATION_DECISION');
    expect((await refusalOf(w.step('NOTIFIED'))).details?.refusal).toBe(
      'AUTHORITY_DECISION_PENDING',
    );
    w.sync(
      await w.helper.recordDecision(
        AUTHORITY,
        w.id,
        {
          intent_id: randomUUID(),
          authority_ref: 'authority://competent',
          jurisdiction_profile_version: 'p1',
          decision: 'NOTIFY',
          recipients: ['authority://dpa'],
          content_ref: 'content://1',
          baseVersion: w.version(),
        } as never,
        'dec',
        NOW,
      ),
    );
    expect((await w.step('NOTIFIED')).state).toBe('NOTIFIED');
  });

  it('BP-INCIDENT-MANAGE-AC-001 US-81.5: closure is refused naming exactly the single unresolved item and succeeds only when all are resolved', async () => {
    for (const left of TRACKED_ITEMS) {
      const w = await privacyIncidentWorld();
      await w.toCorrection([left]);
      const r = await refusalOf(close(w));
      expect(r.details?.unresolvedItems).toEqual([left]);
      expect(await w.helper.get(HANDLER, w.id, NOW)).toMatchObject({
        open: true,
        unresolvedItems: [left],
      });
    }
    const w = await privacyIncidentWorld();
    await w.toCorrection();
    expect(await close(w)).toMatchObject({ state: 'CLOSED' });
  });
});

describe('feature 81 US-81.6 incident visibility and least-privilege access', () => {
  it('BP-INCIDENT-MANAGE-AC-001 US-81.6: handler sees state, scope uncertainty and deadline state without content, and the operator is denied non-disclosingly', async () => {
    const w = await privacyIncidentWorld();
    const view = await w.helper.get(HANDLER, w.id, NOW);
    expect(view).toMatchObject({
      state: 'REPORTED',
      suspectedOrConfirmed: 'SUSPECTED',
      scopeUncertain: true,
      deadlineState: 'UNDECIDED',
      open: true,
    });
    expect(JSON.stringify(view)).not.toContain('Suspected disclosure');
    const probe = await refusalOf(w.helper.get(STRANGER, w.id, NOW));
    expect(probe).toEqual(
      await refusalOf(w.helper.get(STRANGER, randomUUID(), NOW)),
    );
    expect(probe.code).toBe('RESOURCE.NOT_FOUND');
    for (const item of TRACKED_ITEMS) {
      const fresh = await privacyIncidentWorld();
      await fresh.toCorrection([item]);
      expect(
        (await fresh.helper.get(HANDLER, fresh.id, NOW)).unresolvedItems,
      ).toEqual([item]);
    }
  });

  it('BP-PRIVACY-INCIDENT-001 US-81.6: handler access is time-bounded and audited, an expired grant stops working and the denial is recorded', async () => {
    const w = await privacyIncidentWorld();
    await w.helper.get(HANDLER, w.id, NOW);
    const later = new Date(NOW.getTime() + 9 * 3600_000);
    expect((await refusalOf(w.helper.get(HANDLER, w.id, later))).code).toBe(
      'RESOURCE.NOT_FOUND',
    );
    expect(
      w.prisma.privacy_incident_events.rows.filter(
        (e) => e.kind === 'ACCESS_DENIED' && e.actor_id === HANDLER,
      ).length,
    ).toBeGreaterThan(0);
    const g = w.prisma.privacy_incident_access_grants.rows.find(
      (x) => x.grantee_id === HANDLER,
    );
    expect(g?.purposes).not.toContain('READ_SCHOOL_CONTENT');
    expect(g?.content_tenant_id).toBeNull();
  });
});

describe('feature 81 incident register is not yet deployed', () => {
  // The tables come from 20261110124443_81_privacy_incident_register.sql; the fixtures model them before deployment.
  it('declares the Prisma model the pending migration creates [PENDING MIGRATION — NOT DEPLOYED: privacy_incident_events]', () => {
    expect(
      readFileSync(join(__dirname, '../../prisma/schema.prisma'), 'utf8'),
    ).toMatch(/^model privacy_incident_events \{/m);
  });
});
