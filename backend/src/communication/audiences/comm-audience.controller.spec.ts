import 'reflect-metadata';
import { ExecutionContext, Logger, Type, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';
import { OUTBOX_AUDIENCE_LIMIT } from '../outbox/comm-outbox-rules.helper';
import {
  COMM_SCHOOL_APPROVERS,
  DenyAllCommSchoolApprovers,
} from './comm-approver.port';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import { CommAudienceController } from './comm-audience.controller';
import { refuseRacedWrite } from './comm-lifecycle.helper';
import {
  CommAudienceListQueryDto,
  DraftCommAudienceDto,
  PublishCommAudienceDto,
} from './dto/comm-audience.dto';
import { IDS, intent } from './comm-lifecycle-fake.spec-helper';

const HANDLERS = [
  'draft',
  'publish',
  'listDrafts',
  'listDraftMembers',
  'listPublished',
] as const;

const request = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: IDS.drafter, tenant_id: IDS.tenant, ...over },
  }) as unknown as AuthenticatedRequest;

const ACTOR = { tenantId: IDS.tenant, actorId: IDS.drafter };

async function controller() {
  const services = {
    drafts: { draft: jest.fn() },
    publisher: { publish: jest.fn() },
    reads: {
      listDrafts: jest.fn(),
      listDraftMembers: jest.fn(),
      listPublished: jest.fn(),
    },
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [CommAudienceController],
    providers: [
      { provide: CommAudienceDraftService, useValue: services.drafts },
      { provide: CommAudiencePublishService, useValue: services.publisher },
      { provide: CommAudienceReadService, useValue: services.reads },
      { provide: PrismaService, useValue: {} },
      {
        provide: COMM_CAPABILITY_GRANTS,
        useClass: DenyAllCommCapabilityGrants,
      },
      { provide: COMM_SCHOOL_APPROVERS, useClass: DenyAllCommSchoolApprovers },
    ],
  })
    .overrideGuard(
      // The session guard is proven by its own suite.
      (await import('../../auth/supabase.guard')).SupabaseGuard,
    )
    .useValue({ canActivate: () => true })
    .compile();
  return { route: moduleRef.get(CommAudienceController), services };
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
  conversation_id: IDS.conversation,
  purpose: 'guardian_messaging',
  locale: 'en',
  member_relationship_ids: [IDS.link],
  reason: 'Notices',
};

describe('AC6 audience routes', () => {
  beforeEach(() => jest.spyOn(Logger.prototype, 'warn').mockImplementation());
  afterEach(() => jest.restoreAllMocks());

  it('passes the authenticated actor, never a body identity, to the services', async () => {
    const { route, services } = await controller();
    const req = request();
    const body = DRAFT as DraftCommAudienceDto;
    const query = { organization_id: IDS.school };
    await route.draft(body, req);
    await route.publish('d', body as unknown as PublishCommAudienceDto, req);
    await route.listDrafts(query, req);
    await route.listDraftMembers('d', query, req);
    await route.listPublished(query, req);
    expect(services.drafts.draft).toHaveBeenCalledWith(ACTOR, body);
    expect(services.publisher.publish).toHaveBeenCalledWith(ACTOR, 'd', body);
    expect(services.reads.listDrafts).toHaveBeenCalledWith(ACTOR, query);
    expect(services.reads.listDraftMembers).toHaveBeenCalledWith(
      ACTOR,
      'd',
      query,
    );
    expect(services.reads.listPublished).toHaveBeenCalledWith(ACTOR, query);
  });

  it.each([
    ['an actor behind another', { actorSub: IDS.approver }],
    ['an impersonation session', { impersonationSessionId: 'session' }],
  ])('refuses %s', async (_label, user) => {
    const { route, services } = await controller();
    expect(() =>
      route.draft(DRAFT as DraftCommAudienceDto, request(user)),
    ).toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(services.drafts.draft).not.toHaveBeenCalled();
  });

  it.each(HANDLERS)(
    'refuses %s in a release runtime until catalogued',
    async (handler) => {
      const saved = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      const catalogue = new ReleaseCatalogueGateService(
        RELEASE_CATALOGUE_ENTRIES,
        {} as never,
      );
      const guard = new ReleaseOperationGuard(
        new Reflector(),
        { isDisabledFresh: async () => false } as never,
        catalogue,
      );
      const context = {
        getHandler: () => CommAudienceController.prototype[handler],
        getClass: () => CommAudienceController,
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

  it('accepts a whole draft body and refuses each invalid one', async () => {
    await expect(validate(DraftCommAudienceDto, DRAFT)).resolves.toMatchObject(
      DRAFT,
    );
    const tooMany = Array.from({ length: OUTBOX_AUDIENCE_LIMIT + 1 }, (_, i) =>
      intent(i + 1),
    );
    for (const bad of [
      { intent_id: 'x' },
      { organization_id: 'x' },
      { conversation_id: 'x' },
      { purpose: 'marketing' },
      { locale: 'not a locale' },
      { member_relationship_ids: [] },
      { member_relationship_ids: [IDS.link, IDS.link] },
      { member_relationship_ids: ['x'] },
      { member_relationship_ids: tooMany },
      { supersedes_audience_id: 'x' },
      { reason: '   ' },
      { reason: 'r'.repeat(501) },
      { published_by: IDS.approver },
    ]) {
      await expect(
        validate(DraftCommAudienceDto, { ...DRAFT, ...bad }),
      ).rejects.toThrow();
    }
  });

  it('requires intent, school and reason to publish', async () => {
    const body = {
      intent_id: intent(1),
      organization_id: IDS.school,
      reason: 'Checked',
    };
    await expect(validate(PublishCommAudienceDto, body)).resolves.toMatchObject(
      body,
    );
    for (const key of Object.keys(body)) {
      await expect(
        validate(PublishCommAudienceDto, { ...body, [key]: undefined }),
      ).rejects.toThrow();
    }
  });

  it('caps every page at 100', async () => {
    const query = { organization_id: IDS.school };
    await expect(
      validate(CommAudienceListQueryDto, { ...query, limit: '100' }),
    ).resolves.toMatchObject({ limit: 100 });
    await expect(
      validate(CommAudienceListQueryDto, { ...query, limit: '101' }),
    ).rejects.toThrow();
  });

  it('answers a raced unique write with a conflict and keeps other errors', async () => {
    const raced = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    await expect(refuseRacedWrite(Promise.reject(raced))).rejects.toThrow(
      'COMM_VERSION_CONFLICT',
    );
    await expect(
      refuseRacedWrite(Promise.reject(new Error('down'))),
    ).rejects.toThrow('down');
  });

  it('refuses by default: no capability and no named approver', async () => {
    await expect(new DenyAllCommCapabilityGrants().isGranted()).resolves.toBe(
      false,
    );
    await expect(
      new DenyAllCommSchoolApprovers().isNamedApprover(),
    ).resolves.toBe(false);
  });
});
