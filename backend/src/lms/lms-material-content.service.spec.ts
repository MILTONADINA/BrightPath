import {
  approvedDecision,
  PROFILE_VERSION,
  PUBLICATION_VERSION,
} from './lms-guardian-decision.spec-helper';
import { APP_ROLES } from '../auth/app-roles';
import { LmsMaterialContentService } from './lms-material-content.service';

const TENANT = 't1';
const SCHOOL = 'school-a';
const LEARNER_USER = 'learner-user';
const GUARDIAN_USER = 'guardian-user';
const STAFF_USER = 'staff-user';
const LINK = 'https://learn.example.org/lesson-1';
const REGISTRY = {
  host: 'learn.example.org',
  allow_subdomains: false,
  path_prefix: '/',
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  alternative_url: 'https://alt.example.org/offline',
};

/** Tiny in-memory evaluator for the where shapes the access helpers emit. */
function matches(
  row: Record<string, any>,
  where: Record<string, any>,
): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'AND') return (value as any[]).every((w) => matches(row, w));
    if (key === 'OR') return (value as any[]).some((w) => matches(row, w));
    if (value !== null && typeof value === 'object' && 'in' in value) {
      return (value.in as unknown[]).includes(row[key]);
    }
    return row[key] === value;
  });
}

interface World {
  enrolled: boolean;
  materialState: string;
  linkRemoved: boolean;
  grantRevoked: boolean;
  profileGuardianReads: boolean;
  grantProjection: 'summary' | 'content';
  grantSchool: string;
  grantPurpose: string;
  registry: Array<Record<string, unknown>>;
}

const fresh = (): World => ({
  enrolled: true,
  materialState: 'published',
  linkRemoved: false,
  grantRevoked: false,
  profileGuardianReads: true,
  grantProjection: 'content',
  grantSchool: SCHOOL,
  grantPurpose: 'learning_content',
  registry: [REGISTRY],
});

function build(world: World) {
  const material = () => ({
    id: 'm1',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    class_id: 'class-7a',
    course_id: null,
    title: 'Fractions',
    description: 'notes',
    category: 'notes',
    material_type: 'link',
    external_url: LINK,
    publication_state: world.materialState,
    publication_version_no: PUBLICATION_VERSION,
  });
  const storedGrants = () =>
    world.grantRevoked
      ? []
      : [
          {
            id: 'grant-1',
            organization_id: world.grantSchool,
            material_id: 'm1',
            student_id: 'stu1',
            guardian_user_id: GUARDIAN_USER,
            purpose: world.grantPurpose,
            projection: world.grantProjection,
            revoked_at: null,
          },
        ];
  const prisma: any = {
    students: { findFirst: jest.fn(async () => ({ id: 'stu1' })) },
    student_enrollments: {
      findMany: jest.fn(async () =>
        world.enrolled ? [{ class_sections: { class_id: 'class-7a' } }] : [],
      ),
    },
    student_course_enrollments: { findMany: jest.fn(async () => []) },
    student_guardians: {
      findMany: jest.fn(async () =>
        world.linkRemoved ? [] : [{ student_id: 'stu1' }],
      ),
    },
    lms_capability_profile: {
      findMany: jest.fn(async () =>
        world.profileGuardianReads
          ? [
              {
                organization_id: SCHOOL,
                release_profile_version: PROFILE_VERSION,
              },
            ]
          : [],
      ),
    },
    lms_material_guardian_grants: {
      findMany: jest.fn(async () => storedGrants()),
    },
    lms_guardian_grant_decisions: {
      findMany: jest.fn(async () => storedGrants().map(approvedDecision)),
    },
    course_materials: {
      findFirst: jest.fn(async ({ where }: any) =>
        matches(material(), where) ? material() : null,
      ),
      findMany: jest.fn(async ({ where }: any) =>
        [material()].filter((m) => matches(m, where)),
      ),
    },
    lms_external_resource_registry: {
      findMany: jest.fn(async () => world.registry),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'teacher', organization_id: SCHOOL },
      ]),
    },
  };
  return new LmsMaterialContentService(prisma);
}

const read = (service: LmsMaterialContentService, userId: string, role: any) =>
  service.read({ tenantId: TENANT, userId, roles: [role], materialId: 'm1' });

const denied = (p: Promise<unknown>) =>
  expect(p).rejects.toMatchObject({ status: 404 });

describe('LmsMaterialContentService (re-authorized reads)', () => {
  it('US-66.5: an enrolled learner reads a published material; the response carries no public URL field and no partition', async () => {
    const out = await read(build(fresh()), LEARNER_USER, APP_ROLES.STUDENT);
    expect(out).toEqual({
      id: 'm1',
      title: 'Fractions',
      description: 'notes',
      category: 'notes',
      material_type: 'link',
      publication_state: 'published',
      projection: 'content',
      external_url: LINK,
      external_resource_state: 'available',
      alternative_url: null,
    });
    expect(Object.keys(out)).not.toContain('file_url');
    expect(Object.keys(out)).not.toContain('answer_key');
  });

  it('US-66.5: publish to a class, remove the learner, read directly: denied, with no content and no existence disclosed', async () => {
    const world = fresh();
    const service = build(world);
    await expect(
      read(service, LEARNER_USER, APP_ROLES.STUDENT),
    ).resolves.toBeDefined();
    world.enrolled = false;
    await denied(read(service, LEARNER_USER, APP_ROLES.STUDENT));
  });

  it('US-66.5: draft, reviewed and withdrawn material is denied to a learner but readable by staff', async () => {
    for (const state of ['draft', 'reviewed', 'withdrawn']) {
      const world = { ...fresh(), materialState: state };
      await denied(read(build(world), LEARNER_USER, APP_ROLES.STUDENT));
    }
    const out = await read(
      build({ ...fresh(), materialState: 'draft' }),
      STAFF_USER,
      APP_ROLES.TEACHER,
    );
    expect(out.publication_state).toBe('draft');
  });

  it('FR-003: release 1 enables no guardian actor, so a guardian with a perfect grant is denied', async () => {
    await denied(
      read(
        build({ ...fresh(), profileGuardianReads: false }),
        GUARDIAN_USER,
        APP_ROLES.PARENT,
      ),
    );
  });

  it('FR-003: a guardian whose relationship was removed is denied, for a material and the same way for any other', async () => {
    const world = fresh();
    await expect(
      read(build(world), GUARDIAN_USER, APP_ROLES.PARENT),
    ).resolves.toBeDefined();
    world.linkRemoved = true;
    await denied(read(build(world), GUARDIAN_USER, APP_ROLES.PARENT));
  });

  it('FR-003: a guardian with the wrong school or the wrong purpose is denied', async () => {
    await denied(
      read(
        build({ ...fresh(), grantSchool: 'school-b' }),
        GUARDIAN_USER,
        APP_ROLES.PARENT,
      ),
    );
    await denied(
      read(
        build({ ...fresh(), grantPurpose: 'marketing' }),
        GUARDIAN_USER,
        APP_ROLES.PARENT,
      ),
    );
  });

  it('FR-003: a guardian with no grant at all (a current link alone) is denied', async () => {
    const world = fresh();
    const service = build(world);
    world.grantRevoked = true; // no unrevoked grant rows
    await denied(read(service, GUARDIAN_USER, APP_ROLES.PARENT));
  });

  it('FR-003: a valid exact grant permits only its authorized projection; a summary grant never discloses the source', async () => {
    const summary = await read(
      build({ ...fresh(), grantProjection: 'summary' }),
      GUARDIAN_USER,
      APP_ROLES.PARENT,
    );
    expect(summary).toMatchObject({
      projection: 'summary',
      external_url: null,
      external_resource_state: 'none',
    });
    const content = await read(build(fresh()), GUARDIAN_USER, APP_ROLES.PARENT);
    expect(content).toMatchObject({
      projection: 'content',
      external_url: LINK,
    });
  });

  it('FR-003: revocation of the grant denies new access', async () => {
    const world = fresh();
    const service = build(world);
    await expect(
      read(service, GUARDIAN_USER, APP_ROLES.PARENT),
    ).resolves.toBeDefined();
    world.grantRevoked = true;
    await denied(read(service, GUARDIAN_USER, APP_ROLES.PARENT));
  });

  it('FR-007: a stale approved destination reads as unavailable with the approved alternative, never as safe from its domain', async () => {
    const stale = {
      ...fresh(),
      registry: [{ ...REGISTRY, link_status: 'unavailable' }],
    };
    const out = await read(build(stale), LEARNER_USER, APP_ROLES.STUDENT);
    expect(out).toMatchObject({
      external_url: null,
      external_resource_state: 'unavailable',
      alternative_url: 'https://alt.example.org/offline',
    });
    const unapproved = { ...fresh(), registry: [] };
    expect(
      await read(build(unapproved), LEARNER_USER, APP_ROLES.STUDENT),
    ).toMatchObject({
      external_url: null,
      external_resource_state: 'unavailable',
      alternative_url: null,
    });
  });

  describe('SC-004 revocation-ordering property: every ordering of every revocation event denies the next direct read', () => {
    const LEARNER_EVENTS: Array<[string, (w: World) => void]> = [
      ['learner removed from class', (w) => (w.enrolled = false)],
      ['material withdrawn', (w) => (w.materialState = 'withdrawn')],
      ['material returned to draft', (w) => (w.materialState = 'draft')],
    ];
    const GUARDIAN_EVENTS: Array<[string, (w: World) => void]> = [
      ['guardian relationship removed', (w) => (w.linkRemoved = true)],
      ['grant revoked', (w) => (w.grantRevoked = true)],
      ['learner removed from class', (w) => (w.enrolled = false)],
      ['material withdrawn', (w) => (w.materialState = 'withdrawn')],
      [
        'profile stops enabling guardian reads',
        (w) => (w.profileGuardianReads = false),
      ],
    ];

    function permutations<T>(items: T[]): T[][] {
      if (items.length <= 1) return [items];
      return items.flatMap((item, i) =>
        permutations([...items.slice(0, i), ...items.slice(i + 1)]).map(
          (rest) => [item, ...rest],
        ),
      );
    }

    it.each([
      ['learner', LEARNER_USER, APP_ROLES.STUDENT, LEARNER_EVENTS],
      ['guardian', GUARDIAN_USER, APP_ROLES.PARENT, GUARDIAN_EVENTS],
    ] as const)('%s', async (_label, userId, role, events) => {
      let generated = 0;
      for (const ordering of permutations([...events])) {
        const world = fresh();
        const service = build(world);
        await expect(read(service, userId, role)).resolves.toBeDefined();
        for (const [, apply] of ordering) {
          apply(world);
          await denied(read(service, userId, role));
          generated += 1;
        }
      }
      expect(generated).toBeGreaterThanOrEqual(events.length);
    });
  });

  it('BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material', async () => {
    const world = fresh();
    const service = build(world);
    await expect(
      read(service, GUARDIAN_USER, APP_ROLES.PARENT),
    ).resolves.toBeDefined();
    world.linkRemoved = true;
    await denied(read(service, GUARDIAN_USER, APP_ROLES.PARENT));
  });
});
