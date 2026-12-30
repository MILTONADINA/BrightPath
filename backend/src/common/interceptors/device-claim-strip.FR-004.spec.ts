import { of, lastValueFrom } from 'rxjs';
import {
  ACTIVE_DEVICE_RISK_POLICY,
  DeviceClaimStripInterceptor,
  type DeviceClaimRequest,
} from './device-claim-strip.interceptor';

async function verdictFor(body: Record<string, unknown>) {
  const req: DeviceClaimRequest = { body, headers: {} };
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const handled = await lastValueFrom(
    new DeviceClaimStripInterceptor().intercept(ctx, {
      handle: () => of('handled'),
    }),
  );
  return { req, handled };
}

describe('FR-004 a client root/jailbreak/debug claim is an untrusted risk input', () => {
  it('FR-004 no claim value creates privilege, denies the journey or removes recovery', async () => {
    const baseline = await verdictFor({});
    for (const body of [
      { rooted: true },
      { rooted: false },
      { jailbroken: true },
      { emulator: true },
      { debug: true },
    ]) {
      const { req, handled } = await verdictFor(body);
      expect(handled).toBe('handled');
      expect(req.deviceRiskVerdict).toEqual(baseline.req.deviceRiskVerdict);
      expect(req.deviceRiskVerdict).toMatchObject({
        authorityEffect: 'NONE',
        deny: false,
        recoveryAvailable: true,
        persist: false,
        emit: false,
      });
    }
  });

  it('FR-004 a role or tenant smuggled next to the claim is not touched by the strip (DTO whitelisting still refuses it)', async () => {
    const { req } = await verdictFor({
      rooted: false,
      role: 'platform_admin',
      tenant_id: 't-2',
    });
    expect(req.body).toEqual({ role: 'platform_admin', tenant_id: 't-2' });
  });

  it('FR-004 the portal profile configures no device-risk policy', () => {
    expect(ACTIVE_DEVICE_RISK_POLICY).toBeNull();
  });
});
