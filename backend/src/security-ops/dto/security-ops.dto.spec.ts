import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateIncidentDto,
  CreateSecurityRoundDto,
  IncidentQueryDto,
  RoundQueryDto,
} from './security-ops.dto';

describe('security operations DTO contracts', () => {
  const incident = {
    incident_type: 'access',
    severity: 'medium',
    title: 'Tagged incident',
    description: 'Tagged preservation description',
    location: 'North gate',
  };

  it.each([
    [CreateSecurityRoundDto, { checkpoint: 'Tagged checkpoint' }],
    [CreateIncidentDto, incident],
  ])(
    '%p rejects a headerless create without a client UUID',
    async (Dto, body) => {
      const errors = await validate(plainToInstance(Dto, body));
      expect(errors.some((error) => error.property === 'id')).toBe(true);
    },
  );

  it.each([
    [
      CreateSecurityRoundDto,
      {
        id: '30000000-0000-4000-8000-000000000001',
        checkpoint: 'Tagged checkpoint',
      },
    ],
    [
      CreateIncidentDto,
      { id: '40000000-0000-4000-8000-000000000001', ...incident },
    ],
  ])(
    '%p preserves valid offline creates with client UUIDs',
    async (Dto, body) => {
      await expect(validate(plainToInstance(Dto, body))).resolves.toHaveLength(
        0,
      );
    },
  );

  it.each([RoundQueryDto, IncidentQueryDto])(
    '%p exposes only implemented offset controls',
    async (Dto) => {
      const query = plainToInstance(Dto, {
        page: '2',
        limit: '10',
        after: 'ignored-before-fix',
        before: 'ignored-before-fix',
        sort: 'id:asc',
      });
      const errors = await validate(query, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((error) => error.property).sort()).toEqual([
        'after',
        'before',
        'sort',
      ]);
      expect(query.page).toBe(2);
      expect(query.limit).toBe(10);
    },
  );
});

// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D3 domain anchors: the
// patrol/campus-incident DTOs accept no device claim as authority, and the
// global strip keeps a claim from turning into a whitelist 400.
import {
  BadRequestException as F81Bad,
  ValidationPipe as F81Pipe,
} from '@nestjs/common';
import { lastValueFrom as f81Last, of as f81Of } from 'rxjs';
import {
  DeviceClaimStripInterceptor as F81Strip,
  type DeviceClaimRequest as F81Req,
} from '../../common/interceptors/device-claim-strip.interceptor';
import { findDeviceStatusFields as f81Find } from '../../common/graph-security-operations-incidents-policy-helper';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS domain', () => {
  const pipe = new F81Pipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: () => new F81Bad('v'),
  });
  const body = () => ({
    id: '0b1f8a7e-5d1c-4c1e-9a4e-2f7f3c9e1d11',
    incident_type: 'access',
    severity: 'medium',
    title: 'T',
    description: 'D',
    location: 'L',
  });
  const strip = async (req: F81Req) => {
    const ctx = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => req }),
    } as never;
    await f81Last(new F81Strip().intercept(ctx, { handle: () => f81Of(null) }));
    return req;
  };

  it('BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery', async () => {
    const dtoKeys = Object.keys(plainToInstance(CreateIncidentDto, body()));
    expect(f81Find(Object.fromEntries(dtoKeys.map((k) => [k, 1])))).toEqual([]);
    const a = await strip({ body: { ...body(), rooted: true } });
    const b = await strip({ body: { ...body(), rooted: false } });
    expect(a.body).toEqual(b.body);
    expect(a.deviceRiskVerdict).toMatchObject({
      authorityEffect: 'NONE',
      recoveryAvailable: true,
    });
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial', async () => {
    for (const claim of [
      { rooted: true },
      { rooted: false },
      { debug: true },
    ]) {
      const req = await strip({ body: { ...body(), ...claim } });
      await expect(
        pipe.transform(req.body, { type: 'body', metatype: CreateIncidentDto }),
      ).resolves.toBeInstanceOf(CreateIncidentDto);
    }
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained', async () => {
    const req = await strip({
      body: { ...body(), device_status: 'CANARY', isJailbroken: 'CANARY' },
    });
    const dto = await pipe.transform(req.body, {
      type: 'body',
      metatype: CreateIncidentDto,
    });
    expect(JSON.stringify(dto)).not.toContain('CANARY');
  });
});
