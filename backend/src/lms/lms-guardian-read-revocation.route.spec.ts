/**
 * Feature 66 FR-003 (verdict b1229 H1): the real content read route over the
 * real RolesGuard and capability guard, with decisions written by the real
 * guardian grant ceremony into the store that read uses. Only the session and
 * the database are replaced. The reader is a ROLE-LABEL case (a `parent`
 * user_roles row). The ceremony's approver and admission ports are test-bound:
 * production wiring refuses both.
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SECURITY_SCHOOL as SCHOOL,
  SECURITY_TENANT as TENANT,
  SECURITY_USER as GUARDIAN,
  securityRouteAuthentication,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { LmsGuardianGrantService } from './access-grants/guardian-grant.service';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsMaterialContentController } from './lms-material-content.controller';
import { LmsMaterialContentService } from './lms-material-content.service';
import { LmsMaterialDraftService } from './lms-material-draft.service';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-1' }),
}));

const MATERIAL = '44444444-4444-4444-8444-444444444444';
const STUDENT = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';
const DRAFTER = '77777777-7777-4777-8777-777777777777';

type Row = Record<string, unknown>;

function store() {
  const decisions: Row[] = [];
  const grants: Row[] = [];
  const material = {
    id: MATERIAL,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    class_id: 'class-1',
    course_id: null,
    title: 'Fractions',
    description: 'notes',
    category: 'notes',
    material_type: 'file',
    external_url: null,
    publication_state: 'published',
    publication_version_no: 3,
  };
  const ofChain = (chains: unknown[]) =>
    decisions
      .filter((row) => chains.includes(row.chain_id))
      .sort((a, b) => Number(b.version_no) - Number(a.version_no));
  const signIn = securityRoutePrisma();
  signIn.user_roles.findMany.mockResolvedValue([
    { role: 'parent', tenant_id: TENANT, organization_id: SCHOOL },
  ]);
  const prisma = {
    ...signIn,
    lms_capability_profile: {
      findMany: () =>
        Promise.resolve([
          {
            capability: 'materials',
            enabled: true,
            outcome_id: 'outcome-1',
            organization_id: SCHOOL,
            release_profile_version: 'profile-1',
          },
        ]),
      findFirst: () => Promise.resolve({ id: 'profile-1' }),
    },
    student_guardians: {
      findMany: () => Promise.resolve([{ student_id: STUDENT }]),
      findFirst: () => Promise.resolve({ id: 'link-1' }),
    },
    student_enrollments: {
      findMany: () =>
        Promise.resolve([{ class_sections: { class_id: 'class-1' } }]),
      findFirst: () => Promise.resolve({ id: 'enrollment-1' }),
    },
    student_course_enrollments: { findMany: () => Promise.resolve([]) },
    course_materials: {
      findFirst: () => Promise.resolve(material),
      findMany: () => Promise.resolve([material]),
    },
    lms_external_resource_registry: { findMany: () => Promise.resolve([]) },
    students: {
      findFirst: () =>
        Promise.resolve({ id: STUDENT, profile_id: 'learner-user' }),
    },
    schools: { findFirst: () => Promise.resolve({ id: SCHOOL }) },
    profiles: {
      ...signIn.profiles,
      findFirst: () => Promise.resolve({ id: DRAFTER }),
    },
    lms_access_policy_versions: {
      findFirst: () =>
        Promise.resolve({
          id: 'policy-1',
          values: {
            purposes: ['learning_content'],
            projections: ['summary', 'content'],
          },
          effective_from: new Date('2026-01-01T00:00:00Z'),
          effective_until: new Date('2099-01-01T00:00:00Z'),
        }),
    },
    lms_material_guardian_grants: {
      findFirst: () => Promise.resolve(grants[0] ?? null),
      findMany: () => Promise.resolve(grants),
      create: ({ data }: { data: Row }) => {
        const row = { id: `grant-${grants.length + 1}`, revoked_at: null };
        grants.push({ ...data, ...row });
        return Promise.resolve(row);
      },
    },
    lms_guardian_grant_decisions: {
      findFirst: ({ where }: { where: Row }) =>
        Promise.resolve(
          where.intent_id ? null : (ofChain([where.chain_id])[0] ?? null),
        ),
      findMany: ({ where }: { where: { chain_id: { in: string[] } } }) =>
        Promise.resolve(
          ofChain(where.chain_id.in).filter(
            (row, i, all) =>
              all.findIndex((each) => each.chain_id === row.chain_id) === i,
          ),
        ),
      create: ({ data }: { data: Row }) => {
        const row = { ...data, id: `decision-${decisions.length + 1}` };
        decisions.push(row);
        return Promise.resolve(row);
      },
    },
    $executeRaw: () => Promise.resolve(1),
    $transaction: (run: (tx: unknown) => unknown): Promise<unknown> =>
      Promise.resolve(run(prisma)),
  };
  return { prisma, decisions, grants };
}

describe('feature 66 FR-003: the content read follows the latest decision', () => {
  const state = store();
  let app: INestApplication;
  let ceremony: LmsGuardianGrantService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [LmsMaterialContentController],
      providers: [
        LmsMaterialContentService,
        RolesGuard,
        LmsCapabilityGuard,
        { provide: LmsMaterialDraftService, useValue: {} },
        { provide: PrismaService, useValue: state.prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(securityRouteAuthentication)
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    ceremony = new LmsGuardianGrantService(
      app.get(PrismaService),
      { isNamedApprover: () => Promise.resolve(true) },
      { isAdmitted: () => Promise.resolve(true) },
    );
  });

  afterAll(() => app.close());

  beforeEach(() => {
    state.decisions.length = 0;
    state.grants.length = 0;
  });

  let intent = 0;
  const decide = (
    state_: 'approved' | 'revoked',
    projection: 'summary' | 'content' = 'content',
    window = { from: '2026-01-01', until: '2099-01-01' },
  ) =>
    ceremony.decide(
      { tenantId: TENANT, organizationId: SCHOOL, userId: APPROVER },
      {
        intentId: `intent-${++intent}`,
        baseVersion: state.decisions.length,
        requestedBy: DRAFTER,
        reason: 'School decision',
        evidenceRef: 'evidence-1',
        provenanceRef: 'source-1',
        effectiveFrom: new Date(window.from),
        effectiveUntil: new Date(window.until),
        state: state_,
        target: {
          materialId: MATERIAL,
          studentId: STUDENT,
          guardianUserId: GUARDIAN,
          purpose: 'learning_content',
          projection,
          publicationVersion: 3,
          releaseProfileVersion: 'profile-1',
        },
      },
    );
  const read = () =>
    request(app.getHttpServer()).get(`/lms/materials/${MATERIAL}/content`);

  it('serves a guardian the approved projection', async () => {
    await decide('approved');
    const res = await read().expect(200);
    expect(res.body).toMatchObject({ projection: 'content' });
  });

  it('a revoked grant is no longer served', async () => {
    await decide('approved');
    await decide('revoked');
    await read().expect(404);
  });

  it('an expired grant is no longer served', async () => {
    await decide('approved', 'content', {
      from: '2026-01-01',
      until: '2026-02-01',
    });
    await read().expect(404);
  });

  it('a narrowed grant serves only the narrower projection', async () => {
    await decide('approved');
    await decide('approved', 'summary');
    const res = await read().expect(200);
    expect(res.body).toMatchObject({ projection: 'summary' });
  });

  it('a stored grant row with no decision is not served', async () => {
    state.grants.push({
      id: 'grant-1',
      organization_id: SCHOOL,
      material_id: MATERIAL,
      student_id: STUDENT,
      guardian_user_id: GUARDIAN,
      purpose: 'learning_content',
      projection: 'content',
      revoked_at: null,
    });
    await read().expect(404);
  });
});
