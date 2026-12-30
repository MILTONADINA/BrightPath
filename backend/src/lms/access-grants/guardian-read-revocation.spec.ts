/**
 * Feature-66 FR-003 / FR-009.d: a guardian decision governs the existing
 * material read. The decisions are written by the real ceremony service and the
 * read goes over the real route with the real role and capability guards.
 *
 * ROLE-LABEL CASE: the reading guardian is admitted by a `parent` role row;
 * this route admits no stored grant.
 */
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsCapabilityGuard } from '../lms-capability.guard';
import { memoryTable, type Row } from '../lms-lifecycle.spec-helper';
import { LmsMaterialContentController } from '../lms-material-content.controller';
import { LmsMaterialContentService } from '../lms-material-content.service';
import { LmsMaterialDraftService } from '../lms-material-draft.service';
import { LmsGuardianGrantService } from './guardian-grant.service';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-1' }),
}));

const MATERIAL = '50000000-0000-4000-8000-000000000001';
const STUDENT = '40000000-0000-4000-8000-000000000001';
const GUARDIAN = PERSON;
const actor = { tenantId: TENANT, organizationId: SCHOOL, userId: ADMIN };

const material = {
  id: MATERIAL,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  class_id: 'class-1',
  course_id: null,
  title: 'Reading list',
  description: null,
  category: null,
  material_type: 'document',
  publication_state: 'published',
  external_url: null,
};
const profile = {
  tenant_id: TENANT,
  organization_id: SCHOOL,
  capability: 'materials',
  enabled: true,
  guardian_reads_enabled: true,
  outcome_id: 'outcome-1',
};
const enrolment = {
  class_sections: { class_id: 'class-1' },
  course_id: null,
};

let app: INestApplication;
let grants: ReturnType<typeof memoryTable>;
let decisions: Row[];
let ceremony: LmsGuardianGrantService;

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

beforeEach(async () => {
  const w = world();
  for (const row of w.db.user_roles.rows)
    if (row.user_id === GUARDIAN) row.role = 'parent';
  grants = memoryTable();
  decisions = [];
  const newest = () =>
    [...decisions].sort((a, b) => Number(b.version_no) - Number(a.version_no));
  const one = (value: object) => ({
    findFirst: jest.fn(() => Promise.resolve(value)),
    findMany: jest.fn(() => Promise.resolve([value])),
  });
  const none = () => Promise.resolve(null);
  Object.assign(w.db.profiles, {
    findUnique: jest.fn(() =>
      Promise.resolve({ tenant_id: TENANT, status: 'active' }),
    ),
  });
  Object.assign(w.db, {
    // What the role guard's live snapshot reads.
    tenants: {
      findUnique: jest.fn(() =>
        Promise.resolve({ status: 'active', is_active: true }),
      ),
    },
    tenant_security_settings: { findUnique: jest.fn(none) },
    user_sessions: { findFirst: jest.fn(none), findUnique: jest.fn(none) },
    public_users: { findFirst: jest.fn(none) },
    lms_capability_profile: one(profile),
    course_materials: one(material),
    student_guardians: one({ student_id: STUDENT }),
    student_enrollments: one(enrolment),
    student_course_enrollments: {
      findMany: jest.fn(() => Promise.resolve([])),
    },
    students: one({ id: STUDENT, profile_id: OTHER }),
    schools: one({ id: SCHOOL }),
    lms_access_policy_versions: one({
      id: 'policy-1',
      values: {
        purposes: ['learning_content'],
        projections: ['summary', 'content'],
      },
    }),
    lms_material_guardian_grants: grants,
    lms_guardian_grant_decisions: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          newest().find(
            (row) =>
              (where.chain_id === undefined ||
                row.chain_id === where.chain_id) &&
              (where.intent_id === undefined ||
                row.intent_id === where.intent_id),
          ) ?? null,
        ),
      ),
      // `distinct` keeps the first row of each chain in the asked order.
      findMany: jest.fn(() =>
        Promise.resolve(
          newest().filter(
            (row, index, all) =>
              all.findIndex((each) => each.chain_id === row.chain_id) === index,
          ),
        ),
      ),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = { id: `decision-${decisions.length + 1}`, ...data };
        decisions.push(row);
        return Promise.resolve(row);
      }),
    },
  });
  const create = jest.fn(({ data }: { data: Row }) => {
    const row = { id: 'grant-1', revoked_at: null, ...data };
    grants.rows.push(row);
    return Promise.resolve(row);
  });
  Object.assign(grants, { create });
  ceremony = new LmsGuardianGrantService(
    asPrisma(w.db),
    { isNamedApprover: () => Promise.resolve(true) },
    { isAdmitted: () => Promise.resolve(true) },
  );
  const module = await Test.createTestingModule({
    controllers: [LmsMaterialContentController],
    providers: [
      LmsMaterialContentService,
      RolesGuard,
      LmsCapabilityGuard,
      { provide: LmsMaterialDraftService, useValue: {} },
      { provide: PrismaService, useValue: w.prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: GUARDIAN,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  await app.init();
});
afterEach(() => app.close());

let intent = 0;
function decide(
  state: 'approved' | 'revoked',
  projection: 'summary' | 'content',
  window = { from: '2020-01-01', until: '2099-01-01' },
) {
  intent += 1;
  return ceremony.decide(actor, {
    intentId: `intent-${intent}`,
    baseVersion: decisions.length,
    requestedBy: OTHER,
    reason: 'School decision',
    evidenceRef: 'evidence-1',
    provenanceRef: 'source-1',
    effectiveFrom: new Date(window.from),
    effectiveUntil: new Date(window.until),
    state,
    target: {
      materialId: MATERIAL,
      studentId: STUDENT,
      guardianUserId: GUARDIAN,
      purpose: 'learning_content',
      projection,
      publicationVersion: 1,
      releaseProfileVersion: 'profile-1',
    },
  });
}
const read = () =>
  request(app.getHttpServer()).get(`/lms/materials/${MATERIAL}/content`);
const answered = async () => {
  const answer = await read().expect(200);
  return (answer.body as { projection: string }).projection;
};

it('an approval opens the read at the approved projection', async () => {
  await decide('approved', 'content');
  expect(await answered()).toBe('content');
});

it('revocation sentinel: a revoked grant denies the next read', async () => {
  await decide('approved', 'content');
  await decide('revoked', 'content');
  await read().expect(404);
  // The grant row is not rewritten; the decision alone denies.
  expect(grants.rows).toEqual([expect.objectContaining({ revoked_at: null })]);
});

it('projection sentinel: a narrower re-approval narrows the read', async () => {
  await decide('approved', 'content');
  await decide('revoked', 'content');
  await decide('approved', 'summary');
  expect(await answered()).toBe('summary');
});

it('window sentinel: an approval outside its window opens nothing', async () => {
  await decide('approved', 'content', {
    from: '2020-01-01',
    until: '2021-01-01',
  });
  await read().expect(404);
});

it('a grant row with no decision chain keeps its earlier rule', async () => {
  grants.rows.push({
    id: 'legacy-1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    material_id: MATERIAL,
    student_id: STUDENT,
    guardian_user_id: GUARDIAN,
    purpose: 'learning_content',
    projection: 'summary',
    revoked_at: null,
  });
  expect(await answered()).toBe('summary');
});
