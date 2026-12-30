/**
 * STRUCT-SUBJ-001/005 (J115) through HTTP with the real draft and read guards:
 * only the school's stored subject grant admits. The admitted people hold
 * access_grants rows only.
 */
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantOnlyWorld,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
} from '../auth/role-grants/testing/grant-only-world.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { SubjectCatalogueController } from './subject-catalogue.controller';
import {
  SubjectCatalogueDraftGuard,
  SubjectCatalogueReadGuard,
} from './subject-catalogue.guards';
import { SUBJECT_CATALOGUE_APPROVERS } from './subject-catalogue.ports';
import { SubjectCatalogueService } from './subject-catalogue.service';

const WRITE = 'academic.subject.write';
let app: INestApplication;
const draft = jest.fn();
const list = jest.fn();

beforeAll(async () => {
  const world = grantOnlyWorld();
  world.person('holder', { capability: WRITE });
  world.person('administrator', { role: 'school_administrator' });
  world.person('elsewhere', { school: SIBLING, capability: WRITE });
  world.person('foreign', { tenantId: OTHER_TENANT, capability: WRITE });
  const moduleRef = await Test.createTestingModule({
    controllers: [SubjectCatalogueController],
    providers: [
      SubjectCatalogueDraftGuard,
      SubjectCatalogueReadGuard,
      { provide: PrismaService, useValue: world.prisma },
      { provide: SubjectCatalogueService, useValue: { draft, list } },
      {
        provide: SUBJECT_CATALOGUE_APPROVERS,
        useValue: { isNamedApprover: () => Promise.resolve(false) },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(world.session)
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));
  await app.init();
});
afterAll(() => app.close());
beforeEach(() => {
  draft.mockReset().mockResolvedValue({ id: randomUUID() });
  list.mockReset().mockResolvedValue({ data: [], meta: {} });
});

const post = (who: string) =>
  request(app.getHttpServer())
    .post('/subject-catalogue/drafts')
    .set('x-test-person', who)
    .set('Idempotency-Key', randomUUID())
    .send({
      organization_id: SCHOOL,
      subject_code: 'MATH',
      is_core: true,
      base_version: 0,
      reason: 'Ministry core list',
    });
const get = (who: string) =>
  request(app.getHttpServer())
    .get(`/subject-catalogue/drafts?organization_id=${SCHOOL}`)
    .set('x-test-person', who);

describe('J115 subject designation admission', () => {
  it('admits the stored write grant to draft and list', async () => {
    await post('holder').expect(201);
    await get('holder').expect(200);
    expect(draft).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it.each(['administrator', 'elsewhere', 'foreign'])(
    'refuses %s before the service',
    async (who) => {
      await post(who).expect(403);
      await get(who).expect(403);
      expect(draft).not.toHaveBeenCalled();
      expect(list).not.toHaveBeenCalled();
    },
  );
});
