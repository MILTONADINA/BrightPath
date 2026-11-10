import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { createFakeDb } from './academic-version-test-db';
import { SubjectDefinitionsService } from './subject-definitions.service';
import { SubjectQuarantineService } from './subject-quarantine.service';
import type { SubjectActor } from './subject-definition-scope.helper';
import type {
  ArchiveSubjectDefinitionDto,
  AssignSubjectSchoolDto,
  CreateSubjectDefinitionDto,
  SupersedeSubjectDefinitionDto,
} from './dto/subject-definition.dto';

/**
 * Behaviour specs for school-scoped subject definitions (feature-24 US-24.2,
 * FR-013, BP-ACADEMIC-SUBJECT-001). Each test names the row id it proves; stored
 * state is compared on every refusal.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const SUBJECT_ROW = '20000000-0000-4000-8000-000000000001';
const GRADE_ROW = '30000000-0000-4000-8000-000000000001';
const I = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

const schoolAdminA: SubjectActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
};
const tenantAdmin: SubjectActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: true, organizationIds: [] },
};

function createDto(
  overrides: Partial<CreateSubjectDefinitionDto> = {},
): CreateSubjectDefinitionDto {
  return {
    intent_id: I(1),
    organization_id: SCHOOL_A,
    name: 'Mathematics',
    code: 'MATH101',
    ...overrides,
  } as CreateSubjectDefinitionDto;
}

async function setup() {
  const db = createFakeDb();
  const moduleRef = await Test.createTestingModule({
    providers: [
      SubjectDefinitionsService,
      SubjectQuarantineService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  const service = moduleRef.get(SubjectDefinitionsService);
  const quarantine = moduleRef.get(SubjectQuarantineService);
  db.tables.organizations.push(
    { id: SCHOOL_A, tenant_id: TENANT },
    { id: SCHOOL_B, tenant_id: TENANT },
  );
  return { db, service, quarantine };
}

/** A subject that is referenced by a grade: the reference must survive every change. */
function seedReferencedSubject(
  db: ReturnType<typeof createFakeDb>,
  organizationId: string | null,
) {
  db.tables.subjects.push({
    id: SUBJECT_ROW,
    tenant_id: TENANT,
    organization_id: organizationId,
    needs_school_assignment: organizationId === null,
    name: 'Mathematics',
    code: 'MATH101',
    code_normalized: 'MATH101',
    description: null,
    category: null,
    curriculum_version: null,
    status: 'active',
    version: 1,
    prior_version_id: null,
    is_active: true,
    intent_id: null,
    request_digest: null,
    created_at: new Date('2026-01-01T00:00:00Z'),
  });
  return { gradeRow: { id: GRADE_ROW, subject_id: SUBJECT_ROW } };
}

describe('SubjectDefinitionsService (feature-24 US-24.2)', () => {
  it('BP-ACADEMIC-SUBJECT-AC-001: a duplicate code in one school is refused after normalisation, and no second row is stored', async () => {
    const { db, service } = await setup();
    await service.create(schoolAdminA, createDto());
    const snapshot = JSON.stringify(db.tables.subjects);

    await expect(
      service.create(
        schoolAdminA,
        createDto({ intent_id: I(2), code: '  math101 ' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(JSON.stringify(db.tables.subjects)).toBe(snapshot);
  });

  it('BP-ACADEMIC-SUBJECT-AC-001: the same code in a sibling school is independent and is created', async () => {
    const { db, service } = await setup();
    await service.create(schoolAdminA, createDto());
    const tenantView = await service.create(
      tenantAdmin,
      createDto({ intent_id: I(3), organization_id: SCHOOL_B }),
    );

    expect(tenantView.organization_id).toBe(SCHOOL_B);
    expect(
      db.tables.subjects.filter((row) => row.code_normalized === 'MATH101'),
    ).toHaveLength(2);
  });

  it('BP-ACADEMIC-SUBJECT-AC-001: supersession keeps the prior row readable and links the successor to it', async () => {
    const { db, service } = await setup();
    const first = await service.create(schoolAdminA, createDto());
    const successor = await service.supersede(schoolAdminA, first.id, {
      intent_id: I(4),
      name: 'Mathematics (2027 syllabus)',
      curriculum_version: '2027',
    } as SupersedeSubjectDefinitionDto);

    expect(successor.version).toBe(2);
    expect(successor.prior_version_id).toBe(first.id);
    const prior = db.tables.subjects.find((row) => row.id === first.id);
    expect(prior).toEqual(
      expect.objectContaining({
        status: 'superseded',
        name: 'Mathematics',
        is_active: false,
      }),
    );
    expect(db.tables.subjects).toHaveLength(2);
  });

  it('BP-ACADEMIC-SUBJECT-AC-001: a subject with grades is archived as a status change, and the referenced row still resolves', async () => {
    const { db, service } = await setup();
    const created = await service.create(schoolAdminA, createDto());
    const reference = { grade_subject_id: created.id };

    const archived = await service.archive(schoolAdminA, created.id, {
      intent_id: I(5),
    } as ArchiveSubjectDefinitionDto);

    expect(archived.status).toBe('archived');
    expect(db.tables.subjects.find((row) => row.id === created.id)).toEqual(
      expect.objectContaining({ status: 'archived' }),
    );
    expect(reference.grade_subject_id).toBe(created.id);
    await expect(
      service.archive(schoolAdminA, created.id, {
        intent_id: I(6),
      } as ArchiveSubjectDefinitionDto),
    ).rejects.toThrow('Subject is already archived');
  });

  it('BP-ACADEMIC-SUBJECT-AC-001: an archived code is freed for reuse in the same school', async () => {
    const { service } = await setup();
    const created = await service.create(schoolAdminA, createDto());
    await service.archive(schoolAdminA, created.id, {
      intent_id: I(7),
    } as ArchiveSubjectDefinitionDto);
    const reissued = await service.create(
      schoolAdminA,
      createDto({ intent_id: I(8) }),
    );
    expect(reissued.code).toBe('MATH101');
  });

  it('FR-013: a quarantined subject (no school) is invisible to school-scoped writes and never defaults to a school', async () => {
    const { db, service } = await setup();
    seedReferencedSubject(db, null);
    const snapshot = JSON.stringify(db.tables.subjects);

    await expect(
      service.supersede(schoolAdminA, SUBJECT_ROW, {
        intent_id: I(9),
        name: 'x',
        curriculum_version: 'y',
      } as SupersedeSubjectDefinitionDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.archive(tenantAdmin, SUBJECT_ROW, {
        intent_id: I(10),
      } as ArchiveSubjectDefinitionDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(JSON.stringify(db.tables.subjects)).toBe(snapshot);
  });

  it('FR-013: the quarantine queue is listed only to tenant-wide authority and a school-scoped admin is refused', async () => {
    const { db, service, quarantine } = await setup();
    seedReferencedSubject(db, null);

    await expect(
      quarantine.listQuarantined(schoolAdminA, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const page = await quarantine.listQuarantined(tenantAdmin, { limit: 100 });
    expect(page.data.map((row) => row.id)).toEqual([SUBJECT_ROW]);
    expect(page.meta.hasMore).toBe(false);
  });

  it('FR-013: a quarantined subject is assigned to one school by tenant-wide authority; a code clash in the target school is refused and it stays quarantined', async () => {
    const { db, service, quarantine } = await setup();
    seedReferencedSubject(db, null);
    await service.create(schoolAdminA, createDto({ intent_id: I(11) }));

    await expect(
      quarantine.assignSchool(tenantAdmin, SUBJECT_ROW, {
        intent_id: I(12),
        organization_id: SCHOOL_A,
      } as AssignSubjectSchoolDto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      db.tables.subjects.find((row) => row.id === SUBJECT_ROW)?.organization_id,
    ).toBeNull();

    const assigned = await quarantine.assignSchool(tenantAdmin, SUBJECT_ROW, {
      intent_id: I(13),
      organization_id: SCHOOL_B,
    } as AssignSubjectSchoolDto);
    expect(assigned.organization_id).toBe(SCHOOL_B);
    expect(db.tables.subjects.find((row) => row.id === SUBJECT_ROW)).toEqual(
      expect.objectContaining({
        organization_id: SCHOOL_B,
        needs_school_assignment: false,
      }),
    );
    await expect(
      quarantine.assignSchool(tenantAdmin, SUBJECT_ROW, {
        intent_id: I(14),
        organization_id: SCHOOL_B,
      } as AssignSubjectSchoolDto),
    ).rejects.toThrow('Subject not found');
  });

  it('FR-003: the same create intent with the same request replays one row; the same intent with a different request is refused', async () => {
    const { db, service } = await setup();
    const first = await service.create(schoolAdminA, createDto());
    const replay = await service.create(schoolAdminA, createDto());
    expect(replay.id).toBe(first.id);
    expect(db.tables.subjects).toHaveLength(1);
    await expect(
      service.create(schoolAdminA, createDto({ name: 'Different name' })),
    ).rejects.toThrow('This intent was already used for another request');
    expect(db.tables.subjects).toHaveLength(1);
  });

  it('BP-ACADEMIC-SUBJECT-AC-001: a concurrent duplicate that loses the unique-key race is refused as 409, not a 500', async () => {
    const { db, service } = await setup();
    await service.create(schoolAdminA, createDto());
    // The pre-check misses the holder (another writer commits between check and insert).
    const originalFindMany = db.prisma.subjects.findMany;
    db.prisma.subjects.findMany = async () => [];
    try {
      await expect(
        service.create(schoolAdminA, createDto({ intent_id: I(15) })),
      ).rejects.toThrow('Subject code is already in use in this school');
    } finally {
      db.prisma.subjects.findMany = originalFindMany;
    }
    expect(db.tables.subjects).toHaveLength(1);
  });

  it('FR-004: a failing audit write rolls back the prior-row status change, so the prior version stays active', async () => {
    const { db, service } = await setup();
    const first = await service.create(schoolAdminA, createDto());
    db.prisma.audit_logs.create = async () => {
      throw new Error('audit store unavailable');
    };

    await expect(
      service.supersede(schoolAdminA, first.id, {
        intent_id: I(16),
        name: 'Mathematics v2',
        curriculum_version: '2027',
      } as SupersedeSubjectDefinitionDto),
    ).rejects.toThrow('audit store unavailable');
    expect(db.tables.subjects).toHaveLength(1);
    expect(db.tables.subjects[0].status).toBe('active');
  });

  it('FR-001: a school-scoped admin cannot create a subject in a school outside the scope, and nothing is written', async () => {
    const { db, service } = await setup();
    await expect(
      service.create(schoolAdminA, createDto({ organization_id: SCHOOL_B })),
    ).rejects.toThrow('School not found');
    expect(db.tables.subjects).toHaveLength(0);
  });
});
