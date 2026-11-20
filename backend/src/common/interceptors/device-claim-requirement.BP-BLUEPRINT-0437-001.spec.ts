import { ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import {
  evaluateDeviceSignal,
  findDeviceStatusFields,
  isDeviceStatusField,
  scrubDeviceStatusFields,
} from '../graph-security-operations-incidents-policy-helper';
import {
  ACTIVE_DEVICE_RISK_POLICY,
  DeviceClaimRequest,
  DeviceClaimStripInterceptor,
  stripDeviceClaims,
} from './device-claim-strip.interceptor';

const policy = {
  policyId: 'device-risk-native',
  policyVersion: '2026-11-10.1',
  responseRef: 'profile://native/notice',
  falsePositivePath: 'support://false-positive',
  recovery: 'accessible-identity-recovery',
};

const run = async (req: DeviceClaimRequest, outcome: unknown) => {
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  const result = await firstValueFrom(
    new DeviceClaimStripInterceptor().intercept(ctx, {
      handle: () => of(outcome),
    }),
  );
  return result;
};

describe('BP-BLUEPRINT-0437-001 FR-004 a client device flag is an untrusted input that creates no authority and denies nothing', () => {
  it('BP-BLUEPRINT-0437-001 FR-004 rooted true, rooted false and debug claims leave an authorized request body identical and the outcome unchanged', async () => {
    const make = (extra: Record<string, unknown>) =>
      ({
        body: { name: 'Term 1', ...extra },
        headers: {},
      }) as DeviceClaimRequest;
    const outcomes: unknown[] = [];
    const bodies: unknown[] = [];
    const verdicts: unknown[] = [];
    for (const extra of [
      {},
      { rooted: true },
      { rooted: false },
      { isJailbroken: 'true', debug: true },
      { emulator: '1' },
    ]) {
      const req = make(extra);
      outcomes.push(await run(req, { ok: true }));
      bodies.push(req.body);
      verdicts.push(req.deviceRiskVerdict);
    }
    expect(new Set(outcomes.map((o) => JSON.stringify(o))).size).toBe(1);
    expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBe(1);
    expect(bodies[0]).toEqual({ name: 'Term 1' });
    expect(new Set(verdicts.map((v) => JSON.stringify(v))).size).toBe(1);
    expect(verdicts[0]).toMatchObject({
      authorityEffect: 'NONE',
      deny: false,
      recoveryAvailable: true,
    });
  });

  it('BP-BLUEPRINT-0437-001 FR-004 a forged claim cannot carry authority: tenant, role and capability fields are not touched or granted', () => {
    const req = {
      body: { rooted: true, role: 'ADMIN', tenant_id: 't-x' },
      headers: { 'x-device-rooted': 'true', authorization: 'Bearer abc' },
    } as unknown as DeviceClaimRequest;
    const claims = stripDeviceClaims(req);
    expect(claims.rooted).toBe(true);
    expect(req.body).toEqual({ role: 'ADMIN', tenant_id: 't-x' });
    expect(req.headers).toEqual({ authorization: 'Bearer abc' });
    for (const claim of [
      { rooted: true },
      { rooted: false },
      { jailbroken: true },
      { debug: true },
      { emulator: true },
    ]) {
      expect(evaluateDeviceSignal(claim, policy)).toMatchObject({
        authorityEffect: 'NONE',
        deny: false,
        recoveryAvailable: true,
      });
    }
    expect(evaluateDeviceSignal(undefined, null)).toMatchObject({
      authorityEffect: 'NONE',
      deny: false,
      recoveryAvailable: true,
    });
  });

  it('BP-BLUEPRINT-0437-001 FR-004 query and header claims are stripped and an unrooted claim differs from no claim in nothing', () => {
    const req = {
      body: {},
      query: { rooted: 'false', page: '2' },
      headers: { 'x-device-debug': '1' },
    } as unknown as DeviceClaimRequest;
    const claims = stripDeviceClaims(req);
    expect(claims).toEqual({ rooted: false, debug: true });
    expect(req.query).toEqual({ page: '2' });
    expect(req.headers).toEqual({});
    expect(evaluateDeviceSignal({ rooted: false }, policy)).toEqual(
      evaluateDeviceSignal({}, policy),
    );
  });
});

describe('BP-BLUEPRINT-0437-001 FR-005 a policy-specific device response records its own authority, false-positive path and recovery', () => {
  it('BP-BLUEPRINT-0437-001 FR-005 a complete policy yields a recorded response while still denying nothing and keeping recovery', () => {
    const v = evaluateDeviceSignal({ rooted: true }, policy);
    expect(v.response).toEqual({
      policyId: 'device-risk-native',
      policyVersion: '2026-11-10.1',
      responseRef: 'profile://native/notice',
      falsePositivePath: 'support://false-positive',
      recovery: 'accessible-identity-recovery',
    });
    expect(v).toMatchObject({
      deny: false,
      recoveryAvailable: true,
      authorityEffect: 'NONE',
      policyRefusal: null,
    });
  });

  it.each([
    'policyId',
    'policyVersion',
    'falsePositivePath',
    'recovery',
    'responseRef',
  ] as const)(
    'BP-BLUEPRINT-0437-001 FR-005 a policy missing %s is refused as incomplete and changes no outcome',
    (field) => {
      expect(
        evaluateDeviceSignal({ debug: true }, { ...policy, [field]: '' }),
      ).toMatchObject({
        response: null,
        policyRefusal: 'policy_incomplete',
        deny: false,
        recoveryAvailable: true,
      });
    },
  );

  it('BP-BLUEPRINT-0437-001 FR-005 release 1 names no policy so the interceptor attaches no response at all', async () => {
    expect(ACTIVE_DEVICE_RISK_POLICY).toBeNull();
    const req = { body: { rooted: true }, headers: {} } as DeviceClaimRequest;
    await run(req, 'x');
    expect(req.deviceRiskVerdict?.response).toBeNull();
    expect(req.deviceRiskVerdict?.policyRefusal).toBeNull();
  });
});

describe('BP-BLUEPRINT-0437-001 FR-006 no device-status field is emitted or retained without an approved inventory', () => {
  const canary = {
    requestId: 'r-1',
    outcome: 'ok',
    device: {
      isRooted: true,
      os: 'android',
      is_jailbroken: false,
      Emulator: true,
    },
    context: [{ debugMode: true, keep: 1 }],
    debug_meta: { images: [] },
  };

  it('BP-BLUEPRINT-0437-001 FR-006 scrubbing removes every canary field at any depth and keeps truthful non-device data', () => {
    expect(findDeviceStatusFields(canary).sort()).toEqual([
      'context.0.debugMode',
      'device.Emulator',
      'device.isRooted',
      'device.is_jailbroken',
    ]);
    const scrubbed = scrubDeviceStatusFields(canary);
    expect(findDeviceStatusFields(scrubbed)).toEqual([]);
    expect(scrubbed).toEqual({
      requestId: 'r-1',
      outcome: 'ok',
      device: { os: 'android' },
      context: [{ keep: 1 }],
      debug_meta: { images: [] },
    });
    expect(canary.device.isRooted).toBe(true);
  });

  it('BP-BLUEPRINT-0437-001 FR-006 only a field named by an approved inventory survives and the default inventory is empty', () => {
    expect(
      scrubDeviceStatusFields({ isRooted: true, x: 1 }, new Set(['isRooted'])),
    ).toEqual({ isRooted: true, x: 1 });
    expect(scrubDeviceStatusFields({ isRooted: true, x: 1 })).toEqual({ x: 1 });
    for (const k of [
      'rooted',
      'jailbreak',
      'isDebug',
      'device_risk',
      'tamperState',
      'buildType',
    ])
      expect(isDeviceStatusField(k)).toBe(true);
    for (const k of ['debug_meta', 'status', 'path'])
      expect(isDeviceStatusField(k)).toBe(false);
  });

  it('BP-BLUEPRINT-0437-001 FR-006 evaluation never persists or emits a claim and the user operation still reports its truthful outcome', async () => {
    expect(
      evaluateDeviceSignal({ rooted: true, debug: true }, policy),
    ).toMatchObject({ persist: false, emit: false });
    const req = { body: { rooted: true }, headers: {} } as DeviceClaimRequest;
    await expect(run(req, { status: 'FAILED_TRULY' })).resolves.toEqual({
      status: 'FAILED_TRULY',
    });
  });
});
