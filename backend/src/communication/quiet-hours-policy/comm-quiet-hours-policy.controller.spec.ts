import 'reflect-metadata';
import { Logger, Type, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { IDS, intent } from '../audiences/comm-lifecycle-fake.spec-helper';
import {
  releaseRuntimeRefusal,
  requestOf,
} from '../audiences/comm-route.spec-helper';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursPolicyController } from './comm-quiet-hours-policy.controller';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';
import {
  CommQuietHoursListQueryDto,
  DraftCommQuietHoursDto,
  SignCommQuietHoursDto,
} from './dto/comm-quiet-hours-policy.dto';

const request = (over: Record<string, unknown> = {}) =>
  requestOf({ sub: IDS.drafter, tenant_id: IDS.tenant, ...over });

const ACTOR = {
  tenantId: IDS.tenant,
  actorId: IDS.drafter,
  secondFactorVerified: false,
};

async function controller() {
  const services = {
    drafts: { draft: jest.fn() },
    signer: { sign: jest.fn() },
    reads: { listDrafts: jest.fn(), listSigned: jest.fn() },
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [CommQuietHoursPolicyController],
    providers: [
      { provide: CommQuietHoursDraftService, useValue: services.drafts },
      { provide: CommQuietHoursSignService, useValue: services.signer },
      { provide: CommQuietHoursReadService, useValue: services.reads },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return { route: moduleRef.get(CommQuietHoursPolicyController), services };
}

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const validate = (metatype: Type<unknown>, value: unknown) =>
  pipe.transform(value, { type: 'body', metatype });

const DRAFT: DraftCommQuietHoursDto = {
  intent_id: intent(1),
  organization_id: IDS.school,
  channel: 'sms',
  window_kind: 'daily',
  start_minute: 0,
  end_minute: 1439,
  timezone: 'Africa/Nairobi',
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'Rule',
};

describe('AC6 quiet-hours routes', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());
  afterEach(() => jest.restoreAllMocks());

  it('passes the authenticated actor to the services', async () => {
    const { route, services } = await controller();
    const req = request();
    const query = { organization_id: IDS.school };
    const approval = {
      intent_id: intent(2),
      organization_id: IDS.school,
      reason: 'Approved',
    };
    await route.draft(DRAFT, req);
    await route.sign('d', approval, req);
    await route.listDrafts(query, req);
    await route.listSigned(query, req);
    expect(services.drafts.draft).toHaveBeenCalledWith(ACTOR, DRAFT);
    expect(services.signer.sign).toHaveBeenCalledWith(ACTOR, 'd', approval);
    expect(services.reads.listDrafts).toHaveBeenCalledWith(ACTOR, query);
    expect(services.reads.listSigned).toHaveBeenCalledWith(ACTOR, query);
  });

  it('refuses an impersonation session', async () => {
    const { route, services } = await controller();
    expect(() =>
      route.draft(DRAFT, request({ impersonationSessionId: 'session' })),
    ).toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(services.drafts.draft).not.toHaveBeenCalled();
  });

  it.each(['draft', 'sign', 'listDrafts', 'listSigned'] as const)(
    'refuses %s in a release runtime while no manifest admits it',
    async (handler) => {
      await expect(
        releaseRuntimeRefusal(
          CommQuietHoursPolicyController,
          CommQuietHoursPolicyController.prototype[handler],
        ),
      ).resolves.toMatchObject({
        verdict: {
          allow: false,
          code: 'RELEASE.OPERATION.DISABLED',
          reason: 'NOT_ADMITTED',
        },
      });
    },
  );

  it('accepts a whole draft and refuses each invalid field', async () => {
    await expect(
      validate(DraftCommQuietHoursDto, DRAFT),
    ).resolves.toMatchObject(DRAFT);
    for (const bad of [
      { intent_id: 'x' },
      { organization_id: 'x' },
      { channel: 'fax' },
      { window_kind: 'weekly' },
      { start_minute: -1 },
      { start_minute: 1.5 },
      { end_minute: 1440 },
      { timezone: '  ' },
      { timezone: 'z'.repeat(101) },
      { effective_from: 'tomorrow' },
      { effective_to: '2026-13-01' },
      { reason: '' },
      { signed_off_by: IDS.approver },
    ]) {
      await expect(
        validate(DraftCommQuietHoursDto, { ...DRAFT, ...bad }),
      ).rejects.toThrow();
    }
  });

  it('requires intent, school and reason to sign, and caps a page at 100', async () => {
    const body = {
      intent_id: intent(1),
      organization_id: IDS.school,
      reason: 'Approved',
    };
    await expect(validate(SignCommQuietHoursDto, body)).resolves.toMatchObject(
      body,
    );
    for (const key of Object.keys(body)) {
      await expect(
        validate(SignCommQuietHoursDto, { ...body, [key]: undefined }),
      ).rejects.toThrow();
    }
    await expect(
      validate(CommQuietHoursListQueryDto, {
        organization_id: IDS.school,
        limit: '101',
      }),
    ).rejects.toThrow();
  });
});
