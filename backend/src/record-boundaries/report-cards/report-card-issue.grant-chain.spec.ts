/**
 * Feature 31 FR-030..FR-032 (default 21): the report-card issue routes admit a
 * stored named school grant. Real controller, guard, services and pipe; only
 * the database and authentication are replaced. No user_roles row exists.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request = require('supertest');
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
  type Row,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import { RecordBoundariesReportCardIssuesController } from './report-card-issues.controller';
import { RecordBoundariesReportCardIssuesService } from './report-card-issues.service';

const ISSUE = 'record-boundaries.report-card.issue';
const REISSUE = 'record-boundaries.report-card.reissue';
const READ = 'record-boundaries.report-card.issue.read';
const LEARNER = '40000000-0000-4000-8000-000000000001';
const TERM = '40000000-0000-4000-8000-000000000002';
const SECTION = '40000000-0000-4000-8000-000000000003';
const BASE = '/report-cards/issues';

let app: INestApplication;
let world: GrantWorld;
let factorProven: boolean;
let sessionExtra: Row;

function seed() {
  const grade = {
    id: '40000000-0000-4000-8000-000000000004',
    tenant_id: TENANT,
    student_id: LEARNER,
    term_id: TERM,
    class_section_id: SECTION,
    marks_obtained: new Prisma.Decimal('72.50'),
    max_marks: 100,
    percentage: new Prisma.Decimal('72.50'),
    letter_grade: 'B',
    remarks: 'Good progress',
    updated_at: new Date('2026-11-01T08:00:00.000Z'),
    subjects: { name: 'Mathematics' },
    assessments: {
      id: '40000000-0000-4000-8000-000000000005',
      name: 'End of term',
      is_published: true,
      deleted_at: null,
      organization_id: SCHOOL,
    },
  };
  const made = grantWorld({
    students: [{ id: LEARNER, tenant_id: TENANT, organization_id: SCHOOL }],
    grades: [grade],
    grading_systems: [
      {
        id: '40000000-0000-4000-8000-000000000006',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        is_active: true,
        is_default: true,
        system_type: 'percentage',
        grade_ranges: [{ min: 70, letter: 'B' }],
        updated_at: new Date('2026-09-01T00:00:00.000Z'),
      },
    ],
    report_card_issues: [],
  });
  const issues = made.db.report_card_issues as {
    create: (args: { data: Row }) => Promise<Row>;
  };
  const create = issues.create;
  issues.create = ({ data }) =>
    create({ data: { issued_at: new Date(), ...data } });
  return made;
}

const issueBody = () => ({
  intent_id: randomUUID(),
  student_id: LEARNER,
  term_id: TERM,
  class_section_id: SECTION,
  template_id: 'report-card-standard-v1',
  locale: 'en',
});

beforeEach(async () => {
  world = seed();
  factorProven = true;
  sessionExtra = {};
  const module = await Test.createTestingModule({
    controllers: [RecordBoundariesReportCardIssuesController],
    providers: [
      RecordBoundariesReportCardIssuesService,
      RecordBoundariesReportCardIssueReadService,
      { provide: PrismaService, useValue: world.db },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: Row }>();
        req.user = { sub: PERSON, tenant_id: TENANT, ...sessionExtra };
        attachSnapshot(req, {
          kind: 'request',
          subjectId: PERSON,
          mfa: { sessionProven: factorProven },
        } as never);
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterEach(() => app.close());

const http = () => request(app.getHttpServer());
const issues = () => world.rows('report_card_issues');

describe('report-card issue admits a stored named grant', () => {
  it('a holder issues, reads, lists and reissues one report card', async () => {
    [ISSUE, REISSUE, READ].forEach((id) => world.named(id));

    const made = await http().post(BASE).send(issueBody()).expect(201);
    expect(issues()).toHaveLength(1);
    expect(issues()[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      issued_by: PERSON,
    });
    await http().get(`${BASE}/${made.body.id}`).expect(200);
    const list = await http().get(`${BASE}?student_id=${LEARNER}`).expect(200);
    expect(list.body.items ?? list.body.data).toHaveLength(1);

    (world.rows('grades')[0] as Row).letter_grade = 'A';
    await http()
      .post(`${BASE}/${made.body.id}/reissues`)
      .send({ intent_id: randomUUID(), reason: 'Mark fixed', locale: 'en' })
      .expect(201);
    expect(issues()).toHaveLength(2);
  });

  it.each([
    ['no grant', () => undefined],
    [
      'a grant at another school only',
      () => world.named(ISSUE, { organization_id: SIBLING }),
    ],
    ['a revoked grant', () => world.revoke(world.named(ISSUE))],
    ['the read grant only', () => world.named(READ)],
  ])('%s issues nothing', async (_name, arrange) => {
    arrange();
    const res = await http().post(BASE).send(issueBody());
    expect([403, 404]).toContain(res.status);
    expect(issues()).toHaveLength(0);
  });

  it('a support session issues nothing', async () => {
    world.named(ISSUE);
    sessionExtra = {
      impersonationSessionId: randomUUID(),
      actorSub: randomUUID(),
    };
    await http().post(BASE).send(issueBody()).expect(403);
    expect(issues()).toHaveLength(0);
  });

  it('without the second factor asks for step-up and writes nothing; with it the same intent issues once', async () => {
    world.named(ISSUE);
    const body = issueBody();
    factorProven = false;
    const refused = await http().post(BASE).send(body).expect(403);
    expect(JSON.stringify(refused.body)).toContain('STEP_UP');
    expect(issues()).toHaveLength(0);
    factorProven = true;
    await http().post(BASE).send(body).expect(201);
    await http().post(BASE).send(body).expect(201);
    expect(issues()).toHaveLength(1);
  });
});
