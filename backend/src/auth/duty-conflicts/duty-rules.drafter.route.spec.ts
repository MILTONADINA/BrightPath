/**
 * Feature 82 FR-015 (J168) through HTTP with the real standing and reauth
 * guards and the bound authority: the school's stored drafting grant gives a
 * person standing to read and draft. The admitted person holds access_grants
 * rows only. A drafter who has standing but no fresh proof is then asked to
 * re-authenticate; a person with no standing is refused for that first.
 */
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import {
  grantOnlyWorld,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
} from '../role-grants/testing/grant-only-world.spec-helper';
import { SupabaseGuard } from '../supabase.guard';
import { DUTY_RULE_AUTHORITY } from './duty-rule-authority.port';
import { NamedApproverDutyRuleAuthority } from './duty-rule-named-approver.authority';
import { SchoolDutyRulesController } from './duty-rules-school.controller';
import { SchoolDutyRuleStandingGuard } from './duty-rules-standing.guard';
import { DutyRulesService } from './duty-rules.service';

const DRAFT = 'duty_rules.school.draft';
let app: INestApplication;

beforeAll(async () => {
  const world = grantOnlyWorld();
  world.person('drafter', { capability: DRAFT });
  world.person('administrator', { role: 'school_administrator' });
  world.person('elsewhere', { school: SIBLING, capability: DRAFT });
  world.person('foreign', { tenantId: OTHER_TENANT, capability: DRAFT });
  // The school-scope check and the draft list, then no reauth proof at all.
  const $queryRaw = (parts: TemplateStringsArray) => {
    const sql = parts.join('');
    if (sql.includes('public.schools')) return Promise.resolve([{}]);
    return Promise.resolve(sql.includes('MAX(') ? [{ version_no: 0 }] : []);
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [SchoolDutyRulesController],
    providers: [
      DutyRulesService,
      SchoolDutyRuleStandingGuard,
      {
        provide: PrismaService,
        useValue: {
          ...world.prisma,
          $queryRaw,
          session_reauth_proofs: { findFirst: () => Promise.resolve(null) },
        },
      },
      {
        provide: NamedApproverService,
        useValue: { isNamedApprover: () => Promise.resolve(false) },
      },
      {
        provide: DUTY_RULE_AUTHORITY,
        useClass: NamedApproverDutyRuleAuthority,
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(world.session)
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});
afterAll(() => app.close());

const list = (who: string) =>
  request(app.getHttpServer())
    .get(`/access/duty-rules/school/drafts?organization_id=${SCHOOL}`)
    .set('x-test-person', who);
const draft = (who: string) =>
  request(app.getHttpServer())
    .post('/access/duty-rules/school/drafts')
    .set('x-test-person', who)
    .send({
      organization_id: SCHOOL,
      intent_id: randomUUID(),
      base_version: 0,
      reason: 'Separate preparing from approving',
      pairs: [{ operation_a: 'a.b.prepare', operation_b: 'a.b.approve' }],
    });

describe('J168 who can draft a school duty rule', () => {
  it('admits the stored drafting grant to the draft list', async () => {
    await list('drafter').expect(200);
  });

  it('passes standing for the drafter, who is then asked to step up', async () => {
    const response = await draft('drafter').expect(403);
    expect(JSON.stringify(response.body)).toContain('REAUTH');
  });

  it.each(['administrator', 'elsewhere', 'foreign'])(
    'refuses %s for standing, before any step-up',
    async (who) => {
      await list(who).expect(403);
      const response = await draft(who).expect(403);
      expect(JSON.stringify(response.body)).not.toContain('REAUTH');
    },
  );
});
