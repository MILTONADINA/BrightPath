/**
 * Feature 01 FR-023-AC-001/002 (journeys J052 to J054), over HTTP: the six
 * grade writes through the real module's controllers, school-capability guard,
 * actor admission and services, for people who hold only stored access grants
 * (no user_roles row). The stores are in memory; only the identity step is a
 * stand-in.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  ADMIN,
  ADMIN_2,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  STAFF_2,
  TENANT_A,
  grantStoreFake,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationModule } from './academic-publication.module';
import {
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  LEARNER_A,
  LEARNER_B,
  SUBJECT,
  seedSchool,
} from './academic-publication.spec-helper';

const BASE = '/academic-publication/grades';
/** Holds both roles at school A: prepares a grade and holds the approving duties. */
const BOTH = '2b000000-0000-4000-8000-0000000000bb';
const NOBODY = '2b000000-0000-4000-8000-0000000000cc';

/** STAFF teaches the class at school A; ADMIN administers it. STAFF_2 and ADMIN_2 are the same at school A2. */
const PEOPLE: [string, string, string[]][] = [
  [STAFF, SCHOOL_A, ['teacher']],
  [ADMIN, SCHOOL_A, ['school_administrator']],
  [STAFF_2, SCHOOL_A2, ['teacher']],
  [ADMIN_2, SCHOOL_A2, ['school_administrator']],
  [BOTH, SCHOOL_A, ['teacher', 'school_administrator']],
  [NOBODY, SCHOOL_A, []],
];

function seed() {
  const db = new FakeAcademicDb();
  seedSchool(db);
  for (const rows of Object.values(db.tables)) {
    for (const row of rows) {
      row.tenant_id = TENANT_A;
      if ('organization_id' in row) row.organization_id = SCHOOL_A;
    }
  }
  // The sibling school has its own signed policy, so only scope refuses there.
  db.tables.academic_publication_policies.push({
    ...db.tables.academic_publication_policies[0],
    id: randomUUID(),
    organization_id: SCHOOL_A2,
  });
  const grants = grantStoreFake();
  grants.profiles.rows.push(
    { id: BOTH, tenant_id: TENANT_A },
    { id: NOBODY, tenant_id: TENANT_A },
  );
  for (const [principal, school, roles] of PEOPLE) {
    grants.profiles.rows.find((p) => p.id === principal)!.organization_id =
      school;
    for (const role of roles) {
      seedGrant(grants, {
        principal_id: principal,
        organization_id: school,
        role,
      });
    }
  }
  Object.assign(db, {
    access_grants: grants.access_grants,
    access_grant_revocations: grants.access_grant_revocations,
    organizations: grants.organizations,
    profiles: grants.profiles,
  });
  // The recorded teaching relationship the draft and submit writes require.
  const section = {
    id: CLASS,
    tenant_id: TENANT_A,
    classes: null,
    programs: { organization_id: SCHOOL_A },
  };
  db.tables.class_sections = [section];
  db.tables.class_subjects = [STAFF, BOTH].map((teacher_id) => ({
    tenant_id: TENANT_A,
    teacher_id,
    class_section_id: CLASS,
    subject_id: SUBJECT,
    effective_to: null,
    class_sections: section,
    subjects: { id: SUBJECT },
  }));
  return db;
}

interface Session {
  principal: string;
  support?: boolean;
}

let db: FakeAcademicDb;
let app: INestApplication;

beforeEach(async () => {
  db = seed();
  const moduleRef = await Test.createTestingModule({
    controllers: Reflect.getMetadata('controllers', AcademicPublicationModule),
    providers: [
      ...Reflect.getMetadata('providers', AcademicPublicationModule),
      { provide: PrismaService, useValue: db.asPrisma() },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        req.user = {
          sub: req.headers['x-test-principal'],
          tenant_id: TENANT_A,
          ...(req.headers['x-test-support']
            ? { impersonationSessionId: randomUUID() }
            : {}),
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
});
afterEach(() => app.close());

function send(
  method: 'put' | 'post',
  path: string,
  body: object,
  { principal, support }: Session,
) {
  const call = request(app.getHttpServer() as never)
    [method](`${BASE}${path}`)
    .set('x-test-principal', principal);
  if (support) call.set('x-test-support', '1');
  return call.send({ intent_id: randomUUID(), ...body });
}

const newest = (learner = LEARNER_A) =>
  db
    .rows('grade_versions')
    .filter((v) => v.learner_id === learner)
    .sort((a, b) => Number(b.version) - Number(a.version))[0] as {
    id: string;
    version: number;
    state: string;
  };

const draft = (session: Session, learner = LEARNER_A) =>
  send(
    'put',
    `/drafts/${ASSESSMENT}/${learner}`,
    { value: '40', drafted_max_value: '100' },
    session,
  );
const submit = (session: Session) =>
  send(
    'post',
    '/submissions',
    {
      assessment_id: ASSESSMENT,
      base_versions: [LEARNER_A, LEARNER_B].map((learner_id) => ({
        learner_id,
        version: newest(learner_id)?.version ?? 1,
      })),
    },
    session,
  );
const onNewest = (path: string, body: object) => (session: Session) =>
  send('post', `/${newest().id}/${path}`, body, session);
const decide = onNewest('decision', {
  decision: 'APPROVE',
  reason: 'checked',
  conflict_declared: false,
});
const publish = onNewest('publication', { audience: 'AUTHORIZED_STAFF' });
const correct = onNewest('corrections', { value: '45', reason: 'marking' });
const withdraw = onNewest('withdrawal', { reason: 'wrong', notice: 'held' });

type Act = (session: Session) => request.Test;
const by = (principal: string): Session => ({ principal });

/** Carry both learners to the state the write under test starts from. */
async function upTo(
  stage: 'none' | 'drafted' | 'submitted' | 'approved' | 'published',
  preparer = STAFF,
) {
  if (stage === 'none') return;
  for (const learner of [LEARNER_A, LEARNER_B]) {
    await draft(by(preparer), learner).expect(200);
  }
  if (stage === 'drafted') return;
  await submit(by(preparer)).expect(201);
  if (stage === 'submitted') return;
  await decide(by(ADMIN)).expect(201);
  if (stage === 'approved') return;
  await publish(by(ADMIN)).expect(201);
}

const written = () => ({
  versions: db.rows('grade_versions').length,
  intents: db.rows('academic_publication_intents').length,
  publications: db.rows('grade_publications').map((p) => ({ ...p })),
});

const WRITES: {
  name: string;
  act: Act;
  from: Parameters<typeof upTo>[0];
  holder: string;
  /** The other role at the same school, which lacks this duty. */
  lacking: string;
  elsewhere: string;
  status: number;
  state: string;
}[] = [
  {
    name: 'BP-GRADE-DRAFT-001 draft',
    act: (s) => draft(s),
    from: 'none',
    holder: STAFF,
    lacking: ADMIN,
    elsewhere: STAFF_2,
    status: 200,
    state: 'DRAFT',
  },
  {
    name: 'BP-GRADE-SUBMIT-001 submit',
    act: submit,
    from: 'drafted',
    holder: STAFF,
    lacking: ADMIN,
    elsewhere: STAFF_2,
    status: 201,
    state: 'SUBMITTED',
  },
  {
    name: 'BP-GRADE-APPROVE-001 decision',
    act: decide,
    from: 'submitted',
    holder: ADMIN,
    lacking: STAFF,
    elsewhere: ADMIN_2,
    status: 201,
    state: 'APPROVED',
  },
  {
    name: 'BP-GRADE-PUBLISH-001 publication',
    act: publish,
    from: 'approved',
    holder: ADMIN,
    lacking: STAFF,
    elsewhere: ADMIN_2,
    status: 201,
    state: 'PUBLISHED',
  },
  {
    name: 'BP-GRADE-CORRECT-001 correction',
    act: correct,
    from: 'published',
    holder: ADMIN,
    lacking: STAFF,
    elsewhere: ADMIN_2,
    status: 201,
    state: 'SUBMITTED',
  },
  {
    name: 'BP-GRADE-WITHDRAW-001 withdrawal',
    act: withdraw,
    from: 'published',
    holder: ADMIN,
    lacking: STAFF,
    elsewhere: ADMIN_2,
    status: 201,
    state: 'WITHDRAWN',
  },
];

describe.each(WRITES)('FR-023-AC-001 $name over the real route', (write) => {
  beforeEach(() => upTo(write.from));

  it('admits a holder of the duty through a stored grant', async () => {
    await write.act(by(write.holder)).expect(write.status);
    expect(newest().state).toBe(write.state);
  });

  it.each([
    ['a person with no grant', () => by(NOBODY), 403],
    ['a role without the duty', () => by(write.lacking), 403],
    // Grant and profile are both at the sibling school: the record is not found there.
    ['the same duty held at a sibling school', () => by(write.elsewhere), 404],
    [
      'a support session of the holder',
      () => ({ principal: write.holder, support: true }),
      403,
    ],
  ])('refuses %s and appends nothing', async (_who, session, status) => {
    const before = written();
    await write.act(session()).expect(status);
    expect(written()).toEqual(before);
  });
});

describe('FR-023-AC-002 nobody approves or publishes their own work', () => {
  const refusedAsOwn = async (act: Act) => {
    const before = written();
    const response = await act(by(BOTH)).expect(403);
    expect(JSON.stringify(response.body)).toContain('prepare');
    expect(written()).toEqual(before);
  };

  it('BP-GRADE-APPROVE-001 refuses the preparer the decision on their own grade', async () => {
    await upTo('submitted', BOTH);
    await refusedAsOwn(decide);
  });

  it('BP-GRADE-PUBLISH-001 refuses the preparer the publication of their own grade', async () => {
    await upTo('approved', BOTH);
    await refusedAsOwn(publish);
  });

  it('BP-GRADE-CORRECT-001 refuses a corrector the approval of their own correction', async () => {
    await upTo('published');
    await correct(by(BOTH)).expect(201);
    await refusedAsOwn(decide);
  });
});
