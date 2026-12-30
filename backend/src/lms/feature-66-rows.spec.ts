import {
  approvedDecision,
  PROFILE_VERSION,
  PUBLICATION_VERSION,
} from './lms-guardian-decision.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { LMS_CAPABILITIES } from '../common/capabilities/lms-content.capabilities';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { LmsMaterialPublicationService } from './lms-material-publication.service';
import { guardianGrantedProjections } from './lms-guardian-grant.helper';
import { externalLabelsFor } from './lms-material-external-label.helper';
import { currentStaffAuthorityVersion } from './lms-staff-authority.helper';
import {
  LMS_PARTITION_TABLES,
  admitLmsMigrations,
} from './lms-migration-admission.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

/* ---------------------------------------------------------------- guard rows */

function guardFor(
  rows: { capability: string; enabled: boolean; outcome_id: string }[],
) {
  const prisma = {
    lms_capability_profile: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return new LmsCapabilityGuard(new Reflector(), prisma as never);
}
function ctx(capability: (typeof LMS_CAPABILITIES)[number]): ExecutionContext {
  class Target {
    handler() {}
  }
  RequireLmsCapability(capability)(Target);
  return {
    getHandler: () => Target.prototype.handler,
    getClass: () => Target,
    switchToHttp: () => ({ getRequest: () => ({ user: { tenant_id: 't1' } }) }),
  } as unknown as ExecutionContext;
}
const profileRow = (capability: string) => ({
  capability,
  enabled: true,
  outcome_id: 'OUT-1',
});

describe('feature 66 FR-001 / FR-002 capability separation', () => {
  it('BP-BLUEPRINT-0625-001 FR-001: enabling one operation leaves each of the other operations denied with the registered 404', async () => {
    expect(Array.from(LMS_CAPABILITIES).length).toBeGreaterThan(0);
    for (const enabledCapability of LMS_CAPABILITIES) {
      const guard = guardFor([profileRow(enabledCapability)]);
      for (const asked of LMS_CAPABILITIES) {
        const result = guard.canActivate(ctx(asked));
        if (asked === enabledCapability) {
          await expect(result).resolves.toBe(true);
        } else {
          await expect(result).rejects.toMatchObject({
            status: 404,
            response: { code: 'RELEASE.OPERATION.DISABLED' },
          });
        }
      }
    }
  });

  it('BP-BLUEPRINT-0626-001 FR-002: with no selected online-learning outcome no LMS capability is enabled, and a blank outcome selects nothing', async () => {
    for (const rows of [
      [],
      LMS_CAPABILITIES.map((c) => ({ ...profileRow(c), outcome_id: '  ' })),
    ]) {
      const guard = guardFor(rows);
      for (const capability of LMS_CAPABILITIES) {
        await expect(guard.canActivate(ctx(capability))).rejects.toMatchObject({
          status: 404,
        });
      }
    }
    // an explicit outcome enables exactly its own operation
    const explicit = guardFor([profileRow('materials')]);
    await expect(explicit.canActivate(ctx('materials'))).resolves.toBe(true);
    await expect(explicit.canActivate(ctx('assessment'))).rejects.toBeDefined();
  });
});

/* ------------------------------------------------------------------ FR-003 */

const GUARDIAN = 'g1';
const MATERIAL = {
  publication_version_no: PUBLICATION_VERSION,
  id: 'm1',
  organization_id: 'o1',
  class_id: 'cl1',
  course_id: null,
};
const GRANT = {
  id: 'grant-1',
  organization_id: 'o1',
  material_id: 'm1',
  student_id: 's1',
  guardian_user_id: GUARDIAN,
  purpose: 'learning_content',
  projection: 'summary',
  revoked_at: null,
};

function guardianPrisma(over: {
  profile?: unknown[];
  links?: unknown[];
  grants?: unknown[];
  material?: unknown[];
  classes?: string[];
}) {
  return {
    lms_capability_profile: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          over.profile ?? [
            { organization_id: 'o1', release_profile_version: PROFILE_VERSION },
          ],
        ),
    },
    student_guardians: {
      findMany: jest
        .fn()
        .mockResolvedValue(over.links ?? [{ student_id: 's1' }]),
    },
    lms_material_guardian_grants: {
      findMany: jest.fn().mockResolvedValue(over.grants ?? [GRANT]),
    },
    lms_guardian_grant_decisions: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          (over.grants ?? [GRANT]).map((g) =>
            approvedDecision(g as typeof GRANT),
          ),
        ),
    },
    course_materials: {
      findMany: jest.fn().mockResolvedValue(over.material ?? [MATERIAL]),
    },
    student_enrollments: {
      findMany: jest.fn().mockResolvedValue(
        (over.classes ?? ['cl1']).map((class_id) => ({
          class_sections: { class_id },
        })),
      ),
    },
    student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
  };
}
const guardianReads = (prisma: object) =>
  guardianGrantedProjections(prisma as never, 't1', GUARDIAN);

describe('feature 66 FR-003 guardian access', () => {
  it('BP-BLUEPRINT-0627-001 FR-003: a current relationship plus exact grant yields only the granted projection, scoped to the tenant', async () => {
    const prisma = guardianPrisma({});
    const granted = await guardianReads(prisma);
    expect([...granted.entries()]).toEqual([['m1', 'summary']]);
    expect(
      prisma.student_guardians.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
    });
    expect(
      prisma.lms_material_guardian_grants.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      revoked_at: null,
      purpose: 'learning_content',
    });
  });

  it('BP-BLUEPRINT-0627-001 FR-003: no guardian actor is enabled when no school profile enables guardian reads (release 1)', async () => {
    const prisma = guardianPrisma({ profile: [] });
    expect((await guardianReads(prisma)).size).toBe(0);
    expect(prisma.student_guardians.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0627-001 FR-003: a removed relationship, wrong school, wrong purpose or non-published/out-of-audience material is denied', async () => {
    // relationship removed: no current link
    expect((await guardianReads(guardianPrisma({ links: [] }))).size).toBe(0);
    // grant for a different school than the material
    expect(
      (
        await guardianReads(
          guardianPrisma({ grants: [{ ...GRANT, organization_id: 'o2' }] }),
        )
      ).size,
    ).toBe(0);
    // grant naming another purpose
    expect(
      (
        await guardianReads(
          guardianPrisma({ grants: [{ ...GRANT, purpose: 'research' }] }),
        )
      ).size,
    ).toBe(0);
    // grant for a learner the guardian is not currently linked to
    expect(
      (
        await guardianReads(
          guardianPrisma({ grants: [{ ...GRANT, student_id: 's9' }] }),
        )
      ).size,
    ).toBe(0);
    // publication: the material query is restricted to published rows
    const unpublished = guardianPrisma({ material: [] });
    expect((await guardianReads(unpublished)).size).toBe(0);
    expect(
      unpublished.course_materials.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      publication_state: 'published',
    });
    // the learner left the material's audience
    expect(
      (await guardianReads(guardianPrisma({ classes: ['other'] }))).size,
    ).toBe(0);
  });

  it('BP-BLUEPRINT-0627-001 FR-003: revocation denies new access', async () => {
    const revoked = guardianPrisma({ grants: [] });
    expect((await guardianReads(revoked)).size).toBe(0);
    expect(
      revoked.lms_material_guardian_grants.findMany.mock.calls[0][0].where
        .revoked_at,
    ).toBeNull();
  });
});

/* ------------------------------------------------------------------ FR-004 */

const PROV = 'version_no integer NOT NULL, operation_id uuid NOT NULL';
const partitions = Object.values(LMS_PARTITION_TABLES)
  .map(
    (
      t,
    ) => `CREATE TABLE public.${t} (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
ALTER TABLE public.${t} ENABLE ROW LEVEL SECURITY;
CREATE POLICY ${t}_deny ON public.${t} FOR ALL TO anon, authenticated USING (false);`,
  )
  .join('\n');
const aggregate = (columns: string, rls = true) => `
CREATE TABLE public.lms_probe (id uuid PRIMARY KEY, ${columns});
${
  rls
    ? `ALTER TABLE public.lms_probe ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_probe_deny ON public.lms_probe FOR ALL TO anon, authenticated USING (false);`
    : ''
}`;
const findingFor = (sql: string) =>
  admitLmsMigrations([
    { name: '20261110171436_parts.sql', sql: partitions },
    { name: '20261110999999_probe.sql', sql },
  ]).findings.find((f) => f.table === 'lms_probe')?.missing ?? [];

describe('feature 66 FR-004 aggregate admission', () => {
  const SCOPE = 'tenant_id uuid NOT NULL, organization_id uuid NOT NULL';

  it('BP-BLUEPRINT-0628-001 FR-004: an aggregate with scope, provenance and RLS is admitted; each missing control is named', () => {
    expect(findingFor(aggregate(`${SCOPE}, ${PROV}`))).toEqual([]);
    expect(
      findingFor(aggregate(`organization_id uuid NOT NULL, ${PROV}`)),
    ).toContain('scope:tenant_id');
    expect(findingFor(aggregate(`tenant_id uuid NOT NULL, ${PROV}`))).toContain(
      'scope:organization_id',
    );
    expect(findingFor(aggregate(`${SCOPE}, ${PROV}`, false))).toEqual(
      expect.arrayContaining(['rls', 'policy']),
    );
    expect(
      findingFor(aggregate(`${SCOPE}, version_no integer NOT NULL`)),
    ).toContain('provenance');
  });

  it('BP-BLUEPRINT-0628-001 FR-004: answer-key, accommodation, research and moderation payloads must live in their separate partitions', () => {
    const cases: [string, string][] = [
      ['answer_key_ref text', LMS_PARTITION_TABLES.answer_key],
      ['accommodation_details_ref text', LMS_PARTITION_TABLES.accommodation],
      ['research_data_ref jsonb', LMS_PARTITION_TABLES.research],
      ['moderation_reason text', LMS_PARTITION_TABLES.moderation],
    ];
    for (const [column, partition] of cases) {
      expect(findingFor(aggregate(`${SCOPE}, ${PROV}, ${column}`))).toEqual([
        `partition:${partition}`,
      ]);
    }
  });

  it('BP-BLUEPRINT-0628-001 FR-004: generic created/updated timestamps never authorize availability or publication; the published LMS row carries a version and operation', () => {
    expect(
      findingFor(
        aggregate(`${SCOPE}, created_by uuid, published_at timestamptz`),
      ),
    ).toEqual(expect.arrayContaining(['provenance', 'timestamp-authority']));
    expect(
      Object.values(LMS_OPERATION).every((op) => /^lms\.[a-z.]+$/.test(op)),
    ).toBe(true);
    const schema = readFileSync(
      join(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    const model =
      /model lms_material_publication_versions \{[\s\S]*?\n\}/.exec(
        schema,
      )?.[0] ?? '';
    for (const column of [
      'tenant_id',
      'organization_id',
      'version_no',
      'intent_id',
    ]) {
      expect(model).toMatch(new RegExp(`\\n\\s+${column}\\s`));
    }
  });
});

/* ------------------------------------------------- FR-005..008 create path */

const POLICY = {
  id: 'policy-1',
  categories: ['notes', 'worksheet'],
  locales: ['en', 'fr'],
  description_min_chars: 0,
  description_max_chars: 50,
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
const COURSE = '11111111-1111-4111-8111-111111111111';
const CLASS = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const LINK = 'https://learn.example.org/lesson-1';
const ROWS = [{ role: 'teacher', organization_id: null }];

function createService(registry: unknown[] = [HOST]) {
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'o1' }]) },
    course_materials: {
      create: jest.fn().mockResolvedValue({
        id: 'd1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        material_type: 'link',
        external_url: LINK,
        file_url: null,
        publication_state: 'draft',
        publication_version_no: 1,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
        updated_at: new Date('2026-01-01T00:00:00.000Z'),
      }),
    },
    lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
    lms_external_resource_registry: {
      findMany: jest.fn().mockResolvedValue(registry),
    },
    lms_material_publication_versions: {
      create: jest.fn().mockResolvedValue({}),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: { findMany: jest.fn().mockResolvedValue(ROWS) },
    courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
    subjects: {
      findFirst: jest.fn().mockResolvedValue({
        id: 's1',
        departments: { organization_id: 'o1' },
      }),
    },
    classes: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'cl1', organization_id: 'o1' }),
    },
  };
  prisma.$transaction = jest.fn((fn: any) => fn(prisma));
  const service = new LmsMaterialsCreateService(prisma, {} as never);
  return { prisma, service };
}
const valid = (over: Record<string, unknown> = {}) => ({
  title: 'Notes',
  material_type: 'link',
  category: 'notes',
  description: 'short and inert',
  description_locale: 'en',
  external_url: LINK,
  course_id: COURSE,
  ...over,
});
const refused = (over: Record<string, unknown>, registry?: unknown[]) => {
  const { prisma, service } = createService(registry);
  return {
    prisma,
    result: expect(service.create('u1', valid(over) as never, ROWS)).rejects,
  };
};

describe('feature 66 FR-005 single scoped anchor', () => {
  it('BP-BLUEPRINT-0629-001 FR-005: no anchor, both anchors, or a half composite are rejected before any row is written', async () => {
    for (const over of [
      { course_id: undefined },
      { class_id: CLASS, subject_id: SUBJECT },
      { course_id: undefined, class_id: CLASS },
      { course_id: undefined, subject_id: SUBJECT },
    ]) {
      const { prisma, result } = refused(over);
      await result.toMatchObject({
        response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
      });
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0629-001 FR-005: a class and subject from different schools are rejected; a same-school composite is accepted', async () => {
    const cross = createService();
    cross.prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: { organization_id: 'other-school' },
    });
    await expect(
      cross.service.create(
        'u1',
        valid({
          course_id: undefined,
          class_id: CLASS,
          subject_id: SUBJECT,
        }) as never,
        ROWS,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
    });
    expect(cross.prisma.course_materials.create).not.toHaveBeenCalled();

    const same = createService();
    await same.service.create(
      'u1',
      valid({
        course_id: undefined,
        class_id: CLASS,
        subject_id: SUBJECT,
      }) as never,
      ROWS,
    );
    expect(
      same.prisma.course_materials.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      class_id: CLASS,
      subject_id: SUBJECT,
    });
  });
});

describe('feature 66 FR-006 metadata validation', () => {
  it('BP-BLUEPRINT-0630-001 FR-006: an invalid category, oversized description, unsafe markup and unapproved locale are rejected', async () => {
    for (const over of [
      { category: 'not-a-category' },
      { description: 'x'.repeat(51) },
      { description: '<script>alert(1)</script>' },
      { description_locale: 'zz' },
    ]) {
      const { prisma, result } = refused(over);
      await result.toMatchObject({
        response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
      });
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0630-001 FR-006: only validated fields are persisted; an arbitrary extra field is never copied to the row', async () => {
    const { prisma, service } = createService();
    await service.create(
      'u1',
      valid({ evil_field: 'x', notes_html: '<b>' }) as never,
      ROWS,
    );
    const data = prisma.course_materials.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ category: 'notes', description_locale: 'en' });
    expect(data).not.toHaveProperty('evil_field');
    expect(data).not.toHaveProperty('notes_html');
  });
});

describe('feature 66 FR-007 external resource destinations', () => {
  it('BP-BLUEPRINT-0631-001 FR-007: unapproved, tracking, redirect, look-alike and non-https destinations are refused and nothing is fetched', async () => {
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch' as never)
      .mockImplementation(() => {
        throw new Error('network');
      });
    try {
      for (const url of [
        'https://evil.example.net/lesson',
        'https://learn.example.org/lesson?utm_source=x',
        'https://learn.example.org/lesson?redirect=https://evil.example.net',
        'https://learn.example.org.evil.net/lesson',
        'http://learn.example.org/lesson',
      ]) {
        const { prisma, result } = refused({ external_url: url });
        await result.toMatchObject({
          response: { code: 'LMS.EXTERNAL_RESOURCE.REFUSED' },
        });
        expect(prisma.course_materials.create).not.toHaveBeenCalled();
      }
      const empty = refused({}, []);
      await empty.result.toMatchObject({
        response: { code: 'LMS.EXTERNAL_RESOURCE.REFUSED' },
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('BP-BLUEPRINT-0631-001 FR-007: a stale or broken destination is labelled unavailable with the approved alternative; a healthy one is available', async () => {
    const prisma: any = {
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([
          {
            ...HOST,
            link_status: 'broken',
            alternative_url: 'https://learn.example.org/alt',
          },
        ]),
      },
    };
    const rows = [
      { id: 'a', organization_id: 'o1', external_url: LINK },
      {
        id: 'b',
        organization_id: 'o1',
        external_url: 'https://gone.example.net/x',
      },
    ];
    const labels = await externalLabelsFor(prisma, 't1', rows);
    expect(labels.get('a')).toEqual({
      state: 'unavailable',
      alternative_url: 'https://learn.example.org/alt',
    });
    expect(labels.get('b')).toEqual({
      state: 'unavailable',
      alternative_url: null,
    });
    expect(
      prisma.lms_external_resource_registry.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
    });
    prisma.lms_external_resource_registry.findMany.mockResolvedValue([HOST]);
    expect((await externalLabelsFor(prisma, 't1', rows)).get('a')).toEqual({
      state: 'available',
      alternative_url: null,
    });
  });
});

describe('feature 66 FR-008 policy-allowed source', () => {
  it('BP-BLUEPRINT-0632-001 FR-008: neither source, both sources and the wrong kind for the type are refused', async () => {
    for (const over of [
      { external_url: undefined },
      { external_url: '   ' },
      { file_url: COURSE },
      { material_type: 'image', external_url: LINK },
      { material_type: 'link', external_url: undefined, file_url: COURSE },
    ]) {
      const { prisma, result } = refused(over);
      await result.toMatchObject({
        response: { code: 'LMS.MATERIAL.SOURCE_CONFLICT' },
      });
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0632-001 FR-008: a valid external source on an allowed type persists exactly that source and no file reference', async () => {
    const { prisma, service } = createService();
    await service.create(
      'u1',
      valid({ material_type: 'document' }) as never,
      ROWS,
    );
    expect(prisma.course_materials.create.mock.calls[0][0].data).toMatchObject({
      external_url: LINK,
      file_url: null,
      source_kind: 'external',
    });
  });
});

/* ------------------------------------------------------------------ FR-009 */

const SCHOOL = 'school-a';
const AUTHOR = 'author-1';
const REVIEWER = 'reviewer-1';
const INTENT = '11111111-1111-4111-8111-111111111111';
const TEACHER_ROWS = [{ role: 'teacher', organization_id: SCHOOL }];
const ADMIN_ROWS = [{ role: 'admin', organization_id: SCHOOL }];
let AUTHORITY: string | null = null;
beforeAll(async () => {
  const reader: any = {
    user_roles: { findMany: jest.fn().mockResolvedValue(TEACHER_ROWS) },
  };
  AUTHORITY = await currentStaffAuthorityVersion(reader, 't1', 'u1', SCHOOL);
});

function publication(
  state: string,
  version: number,
  authority?: string | null,
) {
  const row = {
    id: 'm1',
    tenant_id: 't1',
    organization_id: SCHOOL,
    course_id: 'c1',
    class_id: null,
    subject_id: null,
    uploaded_by: AUTHOR,
    uploader_assignment_version:
      authority === undefined ? AUTHORITY : authority,
    publication_state: state,
    publication_version_no: version,
  };
  const prisma: any = {
    course_materials: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
    lms_material_publication_versions: {
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_roles: {
      findMany: jest.fn(({ where }: any) =>
        Promise.resolve(where.user_id === REVIEWER ? ADMIN_ROWS : TEACHER_ROWS),
      ),
    },
  };
  prisma.$transaction = jest.fn((fn: any) => fn(prisma));
  return { prisma, service: new LmsMaterialPublicationService(prisma) };
}
const actorOf = (userId: string) => ({
  tenantId: 't1',
  userId,
  roleRows: userId === REVIEWER ? ADMIN_ROWS : TEACHER_ROWS,
});
const body = (base_version: number) => ({ base_version, intent_id: INTENT });

describe('feature 66 FR-009 versioned publication', () => {
  it('BP-BLUEPRINT-0633-001 FR-009: draft, reviewed, published and withdrawn are separate immutable versions, each an appended row', async () => {
    const steps: [
      string,
      number,
      'review' | 'publish' | 'withdraw',
      string,
      string,
    ][] = [
      ['draft', 1, 'review', REVIEWER, 'reviewed'],
      ['reviewed', 2, 'publish', AUTHOR, 'published'],
      ['published', 3, 'withdraw', AUTHOR, 'withdrawn'],
    ];
    for (const [from, version, action, who, to] of steps) {
      const { prisma, service } = publication(from, version);
      await expect(
        service.transition(actorOf(who), 'm1', action, body(version)),
      ).resolves.toEqual({ id: 'm1', state: to, version_no: version + 1 });
      expect(
        prisma.lms_material_publication_versions.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: 't1',
        state: to,
        version_no: version + 1,
        base_version_no: version,
      });
      expect(
        prisma.course_materials.updateMany.mock.calls[0][0].where,
      ).toMatchObject({
        tenant_id: 't1',
        organization_id: SCHOOL,
        publication_state: from,
        publication_version_no: version,
      });
    }
  });

  it('BP-BLUEPRINT-0633-001 FR-009: stale staff authority cannot advance a draft, and an invalid transition or stale base is refused', async () => {
    const stale = publication('draft', 1, 'old-authority');
    await expect(
      stale.service.transition(actorOf(REVIEWER), 'm1', 'review', body(1)),
    ).rejects.toBeDefined();
    expect(stale.prisma.course_materials.updateMany).not.toHaveBeenCalled();

    const draftPublish = publication('draft', 1);
    await expect(
      draftPublish.service.transition(
        actorOf(AUTHOR),
        'm1',
        'publish',
        body(1),
      ),
    ).rejects.toBeDefined();
    const wrongBase = publication('draft', 1);
    await expect(
      wrongBase.service.transition(actorOf(REVIEWER), 'm1', 'review', body(7)),
    ).rejects.toBeDefined();
    for (const p of [draftPublish, wrongBase]) {
      expect(p.prisma.course_materials.updateMany).not.toHaveBeenCalled();
    }
  });
});
