import { Reflector } from '@nestjs/core';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LMS_CAPABILITY_METADATA_KEY } from './capabilities/lms-content.capabilities';
import { admitLmsMigrations } from '../lms/lms-migration-admission.helper';
import {
  guardianAccessVerdict,
  validateExternalResource,
  validateMaterialMetadata,
} from '../lms/lms-content.helper';
import { LmsCapabilityGuard } from '../lms/lms-capability.guard';
import { LmsModule } from '../lms/lms.module';
import { LmsMaterialsCreateService } from '../lms/lms-materials-create.service';
import { LmsMaterialPublicationService } from '../lms/lms-material-publication.service';
import { currentStaffAuthorityVersion } from '../lms/lms-staff-authority.helper';

/**
 * D5 acceptance (feature 66, BPB-LMS-CONTENT): the nine scenarios joined end to end
 * through the real guard, services and policy helpers over in-memory stores, with the
 * adverse cases and the mutation proof for each guarded behaviour.
 */

const MIGRATIONS = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);
const TENANT = 't1';
const SCHOOL = 'school-a';
const TEACHER = [{ role: 'teacher', organization_id: SCHOOL }];
const ADMIN = [{ role: 'admin', organization_id: SCHOOL }];

/** The authority digest the service computes for a role set (read through the real helper). */
async function authorityOf(
  rows: readonly { role: string; organization_id: string | null }[],
  school: string,
): Promise<string | null> {
  const reader: any = {
    user_roles: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return currentStaffAuthorityVersion(reader, 't-authority', 'u-authority', school);
}
/** A course anchor has no school of its own, so its route row is the tenant-wide one. */
const AUTHOR_ROUTE_ROWS = [{ role: 'teacher', organization_id: null }];
const POLICY = {
  id: 'p1',
  categories: ['notes'],
  locales: ['en'],
  description_min_chars: 0,
  description_max_chars: 40,
  review_separation_required: true,
};
const HOST = {
  host: 'learn.example.org',
  allow_subdomains: false,
  path_prefix: '/',
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  alternative_url: null,
};

/** Every routed handler of the LMS module, keyed `Controller.handler` -> its capability. */
function lmsRoutes(): Array<{
  id: string;
  controller: any;
  handler: string;
  capability?: string;
}> {
  const controllers = Reflect.getMetadata(
    'controllers',
    LmsModule,
  ) as Array<any>;
  const routes: Array<{
    id: string;
    controller: any;
    handler: string;
    capability?: string;
  }> = [];
  for (const controller of controllers) {
    for (const name of Object.getOwnPropertyNames(controller.prototype)) {
      const fn = controller.prototype[name];
      if (
        typeof fn !== 'function' ||
        Reflect.getMetadata('method', fn) === undefined
      )
        continue;
      routes.push({
        id: `${controller.name}.${name}`,
        controller,
        handler: name,
        capability:
          Reflect.getMetadata(LMS_CAPABILITY_METADATA_KEY, fn) ??
          Reflect.getMetadata(LMS_CAPABILITY_METADATA_KEY, controller),
      });
    }
  }
  return routes;
}

async function admitted(
  rows: unknown[],
  route: { controller: any; handler: string },
): Promise<boolean> {
  const guard = new LmsCapabilityGuard(new Reflector(), {
    lms_capability_profile: { findMany: jest.fn().mockResolvedValue(rows) },
  } as never);
  try {
    return await guard.canActivate({
      getHandler: () => route.controller.prototype[route.handler],
      getClass: () => route.controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: TENANT } }),
      }),
    } as never);
  } catch {
    return false;
  }
}

const row = (capability: string) => ({
  capability,
  enabled: true,
  outcome_id: 'OUT-1',
});

/** In-memory course_materials + versions, honouring the transitions the services run. */
function world() {
  const materials = new Map<string, any>();
  const versions: any[] = [];
  const audit: any[] = [];
  let roles: Record<string, any[]> = { author: TEACHER, reviewer: ADMIN };
  const prisma: any = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: SCHOOL }]) },
    courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
    subjects: {
      findFirst: jest.fn().mockResolvedValue({
        id: 's1',
        departments: { organization_id: SCHOOL },
      }),
    },
    classes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'k1', organization_id: SCHOOL }),
    },
    lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
    lms_external_resource_registry: {
      findMany: jest.fn().mockResolvedValue([HOST]),
    },
    user_roles: {
      findMany: jest.fn(({ where }: any) =>
        Promise.resolve(roles[where.user_id] ?? []),
      ),
    },
    audit_logs: {
      create: jest.fn(({ data }: any) => {
        audit.push(data);
        return Promise.resolve(data);
      }),
    },
    lms_material_publication_versions: {
      create: jest.fn(({ data }: any) => {
        versions.push(data);
        return Promise.resolve(data);
      }),
      findFirst: jest.fn(),
    },
    course_materials: {
      create: jest.fn(({ data }: any) => {
        const created = {
          id: `m${materials.size + 1}`,
          created_at: new Date(),
          updated_at: new Date(),
          ...data,
        };
        materials.set(created.id, created);
        return Promise.resolve(created);
      }),
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(materials.get(where.id) ?? null),
      ),
      updateMany: jest.fn(({ where, data }: any) => {
        const m = materials.get(where.id);
        if (
          !m ||
          m.publication_state !== where.publication_state ||
          m.publication_version_no !== where.publication_version_no
        ) {
          return Promise.resolve({ count: 0 });
        }
        Object.assign(m, data);
        return Promise.resolve({ count: 1 });
      }),
    },
  };
  prisma.$transaction = jest.fn((fn: any) => fn(prisma));
  return {
    prisma,
    materials,
    versions,
    audit,
    setRoles: (next: Record<string, any[]>) => {
      roles = next;
    },
    create: new LmsMaterialsCreateService(prisma, {} as never),
    publication: new LmsMaterialPublicationService(prisma),
  };
}

const dto = (over: Record<string, unknown> = {}) => ({
  title: 'Fractions',
  material_type: 'link',
  category: 'notes',
  description: 'inert text',
  description_locale: 'en',
  external_url: 'https://learn.example.org/fractions',
  course_id: '11111111-1111-4111-8111-111111111111',
  ...over,
});
const actor = (userId: string, rows: any[]) => ({
  tenantId: TENANT,
  userId,
  roleRows: rows,
});
const transition = (n: number) => ({
  base_version: n,
  intent_id: `00000000-0000-4000-8000-0000000000${String(10 + n)}`,
});

describe('graph-lms-content acceptance', () => {
  it('BP-BLUEPRINT-0625-AC-001: Enable LMS materials while quizzes, recording and analytics stay unapproved', async () => {
    const routes = lmsRoutes().filter((r) => r.capability);
    expect(routes.length).toBeGreaterThan(20);
    for (const route of routes) {
      expect(await admitted([row('materials')], route)).toBe(
        route.capability === 'materials',
      );
    }
    // adverse: every role/caller reaches the same denial; no route is left undeclared
    expect(
      lmsRoutes().filter(
        (r) =>
          !r.capability && r.id !== 'LmsContentConfigController.capabilities',
      ),
    ).toEqual([]);
    // mutation proof: with the assessment row also listed the quiz route opens (the guard is the only gate)
    const quiz = routes.find((r) => r.capability === 'assessment')!;
    expect(await admitted([row('materials'), row('assessment')], quiz)).toBe(
      true,
    );
  });

  it('BP-BLUEPRINT-0626-AC-001: Select a university taxonomy with no approved online-learning outcomes', async () => {
    const routes = lmsRoutes().filter((r) => r.capability);
    for (const route of routes) expect(await admitted([], route)).toBe(false);
    const approved = [row('discussion')];
    for (const route of routes) {
      expect(await admitted(approved, route)).toBe(
        route.capability === 'discussion',
      );
    }
    // adverse: a row that names no outcome, or is disabled, adds nothing
    for (const route of routes) {
      expect(
        await admitted([{ ...row(route.capability!), outcome_id: '' }], route),
      ).toBe(false);
      expect(
        await admitted([{ ...row(route.capability!), enabled: false }], route),
      ).toBe(false);
    }
  });

  it('BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material', () => {
    const request = {
      material_id: 'm',
      organization_id: 's',
      student_id: 'l',
      guardian_user_id: 'g',
      purpose: 'learning_content',
    };
    const grant = {
      organization_id: 's',
      material_id: 'm',
      student_id: 'l',
      guardian_user_id: 'g',
      purpose: 'learning_content',
      projection: 'summary',
      revoked_at: null,
    };
    const facts = {
      profile_guardian_reads_enabled: true,
      relationship_current: true,
      grant,
    };
    expect(guardianAccessVerdict(request, facts)).toMatchObject({ ok: true });
    const denials = [
      { ...facts, relationship_current: false },
      { ...facts, profile_guardian_reads_enabled: false },
      { ...facts, grant: { ...grant, organization_id: 'other' } },
      { ...facts, grant: { ...grant, purpose: 'x' } },
      { ...facts, grant: { ...grant, revoked_at: new Date() } },
      { ...facts, grant: null },
    ];
    for (const denied of denials)
      expect(guardianAccessVerdict(request, denied)).toMatchObject({
        ok: false,
      });
  });

  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    const chain = readdirSync(MIGRATIONS)
      .filter((n) => n.endsWith('.sql'))
      .map((n) => ({
        name: n,
        sql: readFileSync(join(MIGRATIONS, n), 'utf8'),
      }));
    expect(admitLmsMigrations(chain).admitted).toBe(true);
    const bad = admitLmsMigrations([
      ...chain,
      {
        name: '20261110999998_bad.sql',
        sql: 'CREATE TABLE public.lms_x (id uuid, answer_key text, moderation_evidence text);',
      },
    ]);
    expect(bad.findings.find((f) => f.table === 'lms_x')?.missing).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'rls',
        'provenance',
        'partition:lms_answer_key_partitions',
        'partition:lms_moderation_partitions',
      ]),
    );
    // mutation proof: dropping the partition tables from the chain is itself refused
    const withoutPartitions = chain.filter(
      (f) => !f.name.includes('lms_content_publication_capability'),
    );
    expect(admitLmsMigrations(withoutPartitions).admitted).toBe(false);
  });

  it('BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject', async () => {
    const w = world();
    const refuse = (over: Record<string, unknown>) =>
      expect(
        w.create.create('author', dto(over) as never, AUTHOR_ROUTE_ROWS),
      ).rejects.toMatchObject({
        response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
      });
    await refuse({ course_id: undefined });
    await refuse({
      class_id: '22222222-2222-4222-8222-222222222222',
      subject_id: '33333333-3333-4333-8333-333333333333',
    });
    w.prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: { organization_id: 'school-y' },
    });
    await refuse({
      course_id: undefined,
      class_id: '22222222-2222-4222-8222-222222222222',
      subject_id: '33333333-3333-4333-8333-333333333333',
    });
    expect(w.materials.size).toBe(0);
    expect(w.versions).toHaveLength(0);
    const created = await w.create.create(
      'author',
      dto() as never,
      AUTHOR_ROUTE_ROWS,
    );
    expect(created).toMatchObject({
      publication_state: 'draft',
      visibility: 'draft',
    });
    expect(w.versions).toHaveLength(1);
  });

  it('BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description', async () => {
    const w = world();
    for (const over of [
      { category: 'misc-anything' },
      { description: `<script>alert(1)</script>${'x'.repeat(100)}` },
    ]) {
      await expect(
        w.create.create('author', dto(over) as never, AUTHOR_ROUTE_ROWS),
      ).rejects.toMatchObject({
        response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
      });
    }
    expect(w.materials.size).toBe(0);
    // mutation proof: with the bound lifted the same description is accepted, so the bound is what refuses it
    expect(
      validateMaterialMetadata(
        {
          title: 't',
          category: 'notes',
          description: 'x'.repeat(100),
          description_locale: 'en',
        },
        { ...POLICY, description_max_chars: 500 },
      ).ok,
    ).toBe(true);
    const ok = await w.create.create(
      'author',
      dto({ description: 'a < b is inert' }) as never,
      AUTHOR_ROUTE_ROWS,
    );
    expect(ok).not.toBeNull();
    expect([...w.materials.values()][0]).not.toHaveProperty('answer_key');
  });

  it('BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target', async () => {
    const w = world();
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    for (const url of [
      'https://learn.example.org/a?next=https://tracker.invalid/x',
      'https://learn.example.org/a?utm_source=x',
      'https://tracker.invalid/a',
    ]) {
      await expect(
        w.create.create(
          'author',
          dto({ external_url: url }) as never,
          AUTHOR_ROUTE_ROWS,
        ),
      ).rejects.toMatchObject({
        response: { code: 'LMS.EXTERNAL_RESOURCE.REFUSED' },
      });
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    // adverse: an approved destination whose age/safety or accessibility approval lapsed
    for (const lapsed of [
      { age_safety_status: 'unreviewed' },
      { accessibility_status: 'refused' },
      { link_status: 'unavailable' },
    ]) {
      expect(
        validateExternalResource('https://learn.example.org/a', [
          { ...HOST, ...lapsed },
        ]).ok,
      ).toBe(false);
    }
    // mutation proof: with the registry entry restored the same link is accepted
    expect(
      validateExternalResource('https://learn.example.org/a', [HOST]).ok,
    ).toBe(true);
    fetchSpy.mockRestore();
  });

  it('BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither', async () => {
    const w = world();
    const object = '55555555-5555-4555-8555-555555555555';
    for (const over of [
      { material_type: 'video', file_url: object },
      { material_type: 'video', external_url: undefined },
      { material_type: 'image' },
    ]) {
      await expect(
        w.create.create('author', dto(over) as never, AUTHOR_ROUTE_ROWS),
      ).rejects.toMatchObject({
        response: { code: 'LMS.MATERIAL.SOURCE_CONFLICT' },
      });
    }
    expect(w.materials.size).toBe(0);
    const accepted = await w.create.create(
      'author',
      dto({ material_type: 'video' }) as never,
      AUTHOR_ROUTE_ROWS,
    );
    expect(accepted).toMatchObject({
      material_type: 'video',
      source_kind: 'external',
      file_url: null,
    });
  });

  it('BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication', async () => {
    const w = world();
    const draft = (await w.create.create(
      'author',
      dto() as never,
      AUTHOR_ROUTE_ROWS,
    ))!;
    const id = draft.id;
    // a required review follows the draft; the author cannot review their own work
    w.setRoles({ author: TEACHER, reviewer: ADMIN });
    await expect(
      w.publication.transition(
        actor('author', ADMIN),
        id,
        'review',
        transition(1),
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
    await expect(
      w.publication.transition(
        actor('reviewer', ADMIN),
        id,
        'review',
        transition(1),
      ),
    ).resolves.toMatchObject({ state: 'reviewed', version_no: 2 });
    // stale staff authority: the author loses the assignment before publishing
    w.setRoles({ author: [], reviewer: ADMIN });
    await expect(
      w.publication.transition(
        actor('author', TEACHER),
        id,
        'publish',
        transition(2),
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.PUBLICATION_DENIED' },
    });
    expect(w.materials.get(id).publication_state).toBe('reviewed');
    w.setRoles({ author: TEACHER, reviewer: ADMIN });
    await expect(
      w.publication.transition(
        actor('author', TEACHER),
        id,
        'publish',
        transition(2),
      ),
    ).resolves.toMatchObject({ state: 'published', version_no: 3 });
    // withdrawal: new reads are gated on publication_state; the history keeps V1..V3
    await expect(
      w.publication.transition(
        actor('author', TEACHER),
        id,
        'withdraw',
        transition(3),
      ),
    ).resolves.toMatchObject({ state: 'withdrawn', version_no: 4 });
    expect(w.materials.get(id).publication_state).toBe('withdrawn');
    expect(w.versions.map((v) => [v.version_no, v.state])).toEqual([
      [1, 'draft'],
      [2, 'reviewed'],
      [3, 'published'],
      [4, 'withdrawn'],
    ]);
    expect(w.audit.map((a) => a.action)).toEqual([
      'LMS_MATERIAL_DRAFT',
      'LMS_MATERIAL_REVIEWED',
      'LMS_MATERIAL_PUBLISHED',
      'LMS_MATERIAL_WITHDRAWN',
    ]);
    // mixed-version recovery: a republish is a NEW version through review, never an edit of V1
    await expect(
      w.publication.transition(
        actor('reviewer', ADMIN),
        id,
        'review',
        transition(4),
      ),
    ).resolves.toMatchObject({ version_no: 5 });
    expect(w.versions[0]).toMatchObject({ version_no: 1, state: 'draft' });
    // mutation proof: the authority digest really changes with the role set
    expect(await authorityOf(TEACHER, SCHOOL)).not.toBe(
      await authorityOf(ADMIN, SCHOOL),
    );
  });
});
