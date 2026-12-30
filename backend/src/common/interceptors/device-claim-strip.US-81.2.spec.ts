import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { of, lastValueFrom } from 'rxjs';
import {
  DeviceClaimStripInterceptor,
  stripDeviceClaims,
  type DeviceClaimRequest,
} from './device-claim-strip.interceptor';
import { CreateIncidentDto } from '../../security-ops/dto/security-ops.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  exceptionFactory: () => new BadRequestException('validation'),
});

const incidentBody = () => ({
  id: '0b1f8a7e-5d1c-4c1e-9a4e-2f7f3c9e1d11',
  incident_type: 'access',
  severity: 'medium',
  title: 'Gate left open',
  description: 'Found the north gate open',
  location: 'North gate',
});

function run(req: DeviceClaimRequest) {
  const ctx = {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  return lastValueFrom(
    new DeviceClaimStripInterceptor().intercept(ctx, {
      handle: () => of('ok'),
    }),
  );
}

describe('US-81.2 device-risk signals are untrusted inputs', () => {
  it.each([
    { rooted: true },
    { rooted: false },
    { debug: true },
    { isJailbroken: 'true' },
  ])(
    'US-81.2 a request carrying %p validates and authorizes exactly like the same request without it',
    async (claim) => {
      const withClaim: DeviceClaimRequest = {
        body: { ...incidentBody(), ...claim },
        headers: {},
      };
      await run(withClaim);
      const without: DeviceClaimRequest = { body: incidentBody(), headers: {} };
      await run(without);
      expect(withClaim.body).toEqual(without.body);
      await expect(
        pipe.transform(withClaim.body, {
          type: 'body',
          metatype: CreateIncidentDto,
        }),
      ).resolves.toBeInstanceOf(CreateIncidentDto);
      expect(withClaim.deviceRiskVerdict).toEqual(without.deviceRiskVerdict);
      expect(withClaim.deviceRiskVerdict).toMatchObject({
        authorityEffect: 'NONE',
        deny: false,
        recoveryAvailable: true,
      });
    },
  );

  it('US-81.2 without the strip the same claim would be a blanket 400 (mutation witness)', async () => {
    await expect(
      pipe.transform(
        { ...incidentBody(), rooted: true },
        { type: 'body', metatype: CreateIncidentDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('US-81.2 header and query claims are removed and never retained on the request', () => {
    const req: DeviceClaimRequest = {
      body: {},
      query: { debug_mode: '1', page: '2' },
      headers: { 'x-device-rooted': 'true', 'x-request-id': 'r-1' },
    };
    const claims = stripDeviceClaims(req);
    expect(claims).toEqual({ rooted: true, debug: true });
    expect(req.headers).toEqual({ 'x-request-id': 'r-1' });
    expect(req.query).toEqual({ page: '2' });
  });
});
