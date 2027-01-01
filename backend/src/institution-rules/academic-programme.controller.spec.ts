import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { INSTITUTION_RULES_CAPABILITY_GRANTS } from '../common/capabilities/institution-model-rules.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicProgrammeController } from './academic-programme.controller';
import { ACADEMIC_PROGRAMME_APPROVERS } from './academic-programme.ports';
import { AcademicProgrammeService } from './academic-programme.service';
import { InstitutionRulesCapabilityGuard } from './institution-rules-capability.guard';
import {
  APPROVER,
  DRAFTER,
  SCHOOL_A,
  SCHOOL_B,
  T1,
  draftDto,
  programmeDb,
} from './academic-programme.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

/** What the stored grants answer; the real reads are in the J084 route spec. */
const mockHeld: Record<string, string> = {};

jest.mock('./academic-programme-authority.helper', () => {
  const real = jest.requireActual<
    typeof import('./academic-programme-authority.helper')
  >('./academic-programme-authority.helper');
  const common =
    jest.requireActual<typeof import('@nestjs/common')>('@nestjs/common');
  return {
    ...real,
    runProgrammeWrite: async (
      _prisma: unknown,
      request: { user: { sub: string; tenant_id: string } },
      school: string,
      capability: string,
      write: (actor: object, live: () => Promise<void>) => Promise<unknown>,
    ) => {
      if (school !== mockHeld.school) throw new common.NotFoundException();
      if (mockHeld[capability] !== request.user.sub)
        throw new common.ForbiddenException();
      const { sub: userId, tenant_id: tenantId } = request.user;
      return write({ userId, tenantId }, () => Promise.resolve());
    },
  };
});

const BASE = '/university/programmes';

describe('STRUCT-PROG-001/002 routes', () => {
  let app: INestApplication;
  let db: Awaited<ReturnType<typeof programmeDb>>;
  let actor = DRAFTER;
  let capabilities: string[] = [];

  beforeEach(async () => {
    db = await programmeDb();
    actor = DRAFTER;
    capabilities = ['university.curriculum_rule.read'];
    Object.assign(mockHeld, {
      school: SCHOOL_A,
      'academic.programme.draft': DRAFTER,
      'academic.programme.publish': APPROVER,
    });
    const moduleRef = await Test.createTestingModule({
      controllers: [AcademicProgrammeController],
      providers: [
        AcademicProgrammeService,
        InstitutionRulesCapabilityGuard,
        { provide: PrismaService, useValue: db.prisma },
        {
          provide: ACADEMIC_PROGRAMME_APPROVERS,
          useValue: {
            isNamedApprover: (_school: string, _family: string, id: string) =>
              Promise.resolve(id === APPROVER),
          },
        },
        {
          provide: INSTITUTION_RULES_CAPABILITY_GRANTS,
          useValue: {
            grantsFor: (_tenant: string, id: string) =>
              Promise.resolve(
                id === DRAFTER
                  ? capabilities.map((capability) => ({
                      capability,
                      organization_id: SCHOOL_A,
                    }))
                  : [],
              ),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(
      (
        req: Request & { user?: object },
        _res: Response,
        next: NextFunction,
      ) => {
        req.user = { sub: actor, tenant_id: T1 };
        next();
      },
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(() => app.close());

  const post = (path: string, body: object, key?: string) => {
    const call = request(app.getHttpServer()).post(path).send(body);
    return key ? call.set('Idempotency-Key', key) : call;
  };
  const get = (path: string) => request(app.getHttpServer()).get(path);

  it('drafts, publishes by the named person and lists', async () => {
    const draft = await post(`${BASE}/drafts`, draftDto(), 'k-1').expect(201);
    actor = APPROVER;
    const version = await post(
      `${BASE}/drafts/${draft.body.id}/publish`,
      { organization_id: SCHOOL_A },
      'k-2',
    ).expect(201);
    expect(version.body).toMatchObject({
      academic_program_id: draft.body.programme_id,
      version_no: 1,
    });
    actor = DRAFTER;
    const list = await get(`${BASE}?organization_id=${SCHOOL_A}`).expect(200);
    expect(list.body.items).toHaveLength(2);
    const drafts = await get(
      `${BASE}/drafts?organization_id=${SCHOOL_A}`,
    ).expect(200);
    expect(drafts.body.items[0].published_version_no).toBe(1);
    expect([list.body.pagination, drafts.body.pagination]).toEqual([
      'LIVE_KEYSET',
      'LIVE_KEYSET',
    ]);
  });

  it('refuses drafting and listing without the capability at that school', async () => {
    capabilities = [];
    mockHeld['academic.programme.draft'] = '';
    await post(`${BASE}/drafts`, draftDto(), 'k-1').expect(403);
    await get(`${BASE}?organization_id=${SCHOOL_A}`).expect(403);
    await get(`${BASE}/drafts?organization_id=${SCHOOL_A}`).expect(403);
    // The old institution-rules capability no longer admits a drafter.
    capabilities = ['university.curriculum_rule.version'];
    await post(`${BASE}/drafts`, draftDto(), 'k-1').expect(403);
    await get(`${BASE}?organization_id=${SCHOOL_A}`).expect(403);
  });

  it('refuses a school the capability was not granted at', async () => {
    await post(
      `${BASE}/drafts`,
      draftDto({ organization_id: SCHOOL_B }),
      'k-1',
    ).expect(404);
    await get(`${BASE}?organization_id=${SCHOOL_B}`).expect(404);
    await get(`${BASE}/drafts?organization_id=${SCHOOL_B}`).expect(404);
    expect(db.data.academic_programme_drafts).toHaveLength(0);
  });

  it('requires a bounded Idempotency-Key on both writes', async () => {
    await post(`${BASE}/drafts`, draftDto()).expect(400);
    await post(`${BASE}/drafts`, draftDto(), 'k'.repeat(129)).expect(400);
    const draft = await post(`${BASE}/drafts`, draftDto(), 'k-1').expect(201);
    actor = APPROVER;
    await post(`${BASE}/drafts/${draft.body.id}/publish`, {
      organization_id: SCHOOL_A,
    }).expect(400);
  });

  it.each([
    ['name', '  '],
    ['code', 'x'.repeat(51)],
    ['duration_years', '0'],
    ['duration_years', '100'],
    ['duration_years', 3],
    ['total_credits', -1],
    ['is_offered', undefined],
    ['effective_from', '2026-01-01'],
    ['effective_from', '2026-02-30T00:00:00Z'],
    ['accreditation_status', 'accredited'],
  ])('refuses %s = %p', async (field, value) => {
    await post(`${BASE}/drafts`, draftDto({ [field]: value }), 'k-1').expect(
      400,
    );
  });

  it('caps a page at 100 rows', async () => {
    await get(`${BASE}?organization_id=${SCHOOL_A}&limit=101`).expect(400);
  });
});
