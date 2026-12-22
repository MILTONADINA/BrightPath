import 'reflect-metadata';
import { ExecutionContext, Logger, Type, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { IDS, intent } from '../audiences/comm-lifecycle-fake.spec-helper';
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
  ({
    user: { sub: IDS.drafter, tenant_id: IDS.tenant, ...over },
  }) as unknown as AuthenticatedRequest;

const ACTOR = { tenantId: IDS.tenant, actorId: IDS.drafter };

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

const DRAFT = {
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
    const body = DRAFT as DraftCommQuietHoursDto;
    const query = { organization_id: IDS.school };
    await route.draft(body, req);
    await route.sign('d', body as unknown as SignCommQuietHoursDto, req);
    await route.listDrafts(query, req);
    await route.listSigned(query, req);
    expect(services.drafts.draft).toHaveBeenCalledWith(ACTOR, body);
    expect(services.signer.sign).toHaveBeenCalledWith(ACTOR, 'd', body);
    expect(services.reads.listDrafts).toHaveBeenCalledWith(ACTOR, query);
    expect(services.reads.listSigned).toHaveBeenCalledWith(ACTOR, query);
  });

  it('refuses an impersonation session', async () => {
    const { route, services } = await controller();
    expect(() =>
      route.draft(
        DRAFT as DraftCommQuietHoursDto,
        request({ impersonationSessionId: 'session' }),
      ),
    ).toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(services.drafts.draft).not.toHaveBeenCalled();
  });

  it.each(['draft', 'sign', 'listDrafts', 'listSigned'] as const)(
    'refuses %s in a release runtime until catalogued',
    async (handler) => {
      const saved = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      const guard = new ReleaseOperationGuard(
        new Reflector(),
        { isDisabledFresh: async () => false } as never,
        new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {} as never),
      );
      const context = {
        getHandler: () => CommQuietHoursPolicyController.prototype[handler],
        getClass: () => CommQuietHoursPolicyController,
        getType: () => 'http',
        switchToHttp: () => ({ getRequest: () => ({}) }),
      } as unknown as ExecutionContext;
      try {
        await expect(guard.canActivate(context)).rejects.toMatchObject({
          code: 'RELEASE.OPERATION.DISABLED',
        });
      } finally {
        process.env.NODE_ENV = saved;
      }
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
