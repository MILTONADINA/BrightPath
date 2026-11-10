import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicLevelStructuresService } from './academic-level-structures.service';
import { AcademicLevelStructureQueryService } from './academic-level-structure-query.service';
import type { AcademicLevelActor } from './academic-level-structure-read.helper';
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
import type {
  CreateLevelStructureDto,
  SupersedeLevelStructureDto,
} from './dto/level-structure.dto';

/**
 * FR-004 (BP-AUDIT-WRITE-001, BP-AUDIT-ATOMICITY-001): every protected mutation of
 * feature 24 writes its audit fact in the same transaction as its effect. The
 * fact names the spec action, carries opaque identifiers and scalar metadata only,
 * and an audit failure leaves no effect behind.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const I = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;
const QUARANTINED = '20000000-0000-4000-8000-000000000009';

const levelActor: AcademicLevelActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const subjectActor: SubjectActor = {
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: true, organizationIds: [] },
};

const createLevel: CreateLevelStructureDto = {
  intent_id: I(1),
  organization_id: SCHOOL,
  institution_type: 'PRIMARY',
  effective_from: '2027-01-15',
  levels: [{ code: 'P1', name: 'Primary one' }],
} as CreateLevelStructureDto;

const supersedeLevel: SupersedeLevelStructureDto = {
  intent_id: I(2),
  effective_from: '2027-06-01',
  levels: [{ code: 'P1', name: 'Primary one (renamed)' }],
} as SupersedeLevelStructureDto;

const createSubject: CreateSubjectDefinitionDto = {
  intent_id: I(3),
  organization_id: SCHOOL,
  name: 'Mathematics',
  code: 'MATH101',
} as CreateSubjectDefinitionDto;

const archiveSubject = {
  intent_id: I(5),
} as ArchiveSubjectDefinitionDto;

const assignSchool = {
  intent_id: I(6),
  organization_id: SCHOOL,
} as AssignSubjectSchoolDto;

const supersedeSubject: SupersedeSubjectDefinitionDto = {
  intent_id: I(4),
  name: 'Mathematics (revised)',
  curriculum_version: '2027',
} as SupersedeSubjectDefinitionDto;

async function setup() {
  const db = createFakeDb();
  const moduleRef = await Test.createTestingModule({
    providers: [
      AcademicLevelStructuresService,
      AcademicLevelStructureQueryService,
      SubjectDefinitionsService,
      SubjectQuarantineService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  db.tables.organizations.push({ id: SCHOOL, tenant_id: TENANT });
  db.tables.subjects.push({
    id: QUARANTINED,
    tenant_id: TENANT,
    organization_id: null,
    needs_school_assignment: true,
    name: 'Legacy',
    code: 'LEG1',
    code_normalized: 'LEG1',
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
  return {
    db,
    levels: moduleRef.get(AcademicLevelStructuresService),
    subjects: moduleRef.get(SubjectDefinitionsService),
    quarantine: moduleRef.get(SubjectQuarantineService),
  };
}

/**
 * Every changes value is an opaque id (keys ending `_id`), a closed-vocabulary
 * code or a number. No free text (names, codes, descriptions, reasons) and no
 * nested payload.
 */
function isOpaqueOnly(changes: Record<string, unknown>): boolean {
  return Object.entries(changes).every(([key, value]) => {
    if (/^(name|code|description|reason|payload|email)/.test(key)) return false;
    if (value === null || typeof value === 'number') return true;
    if (typeof value !== 'string') return false;
    return key.endsWith('_id') || /^[A-Z][A-Z_]*$/.test(value);
  });
}

describe('feature-24 audit atomicity (FR-004)', () => {
  it('FR-004: each feature mutation writes its spec audit action with opaque metadata only', async () => {
    const { db, levels, subjects, quarantine } = await setup();
    const level = await levels.create(levelActor, createLevel);
    await levels.supersede(levelActor, level.id, supersedeLevel);
    const subject = await subjects.create(subjectActor, createSubject);
    await subjects.supersede(subjectActor, subject.id, supersedeSubject);
    await subjects.archive(subjectActor, subject.id, archiveSubject);
    await quarantine.assignSchool(subjectActor, QUARANTINED, assignSchool);

    expect(db.tables.audit_logs.map((row) => row.action)).toEqual([
      'academic.level.created',
      'academic.level.superseded',
      'academic.subject.created',
      'academic.subject.superseded',
      'academic.subject.archived',
      'academic.subject.school_assigned',
    ]);
    for (const row of db.tables.audit_logs) {
      expect(row.user_id).toBe(ACTOR);
      expect(isOpaqueOnly(row.changes as Record<string, unknown>)).toBe(true);
    }
  });

  it('FR-004: a failed audit write rolls back a level create with no structure or level rows stored', async () => {
    const { db, levels } = await setup();
    db.prisma.audit_logs.create = async () => {
      throw new Error('audit store unavailable');
    };
    const before = JSON.stringify(db.tables);

    await expect(levels.create(levelActor, createLevel)).rejects.toThrow(
      'audit store unavailable',
    );
    expect(JSON.stringify(db.tables)).toBe(before);
  });

  it('FR-004: a failed audit write rolls back a subject create with no subject row stored', async () => {
    const { db, subjects } = await setup();
    db.prisma.audit_logs.create = async () => {
      throw new Error('audit store unavailable');
    };
    const before = JSON.stringify(db.tables);

    await expect(subjects.create(subjectActor, createSubject)).rejects.toThrow(
      'audit store unavailable',
    );
    expect(JSON.stringify(db.tables)).toBe(before);
  });

  it('FR-004: a failed audit write rolls back a quarantined subject assignment', async () => {
    const { db, quarantine } = await setup();
    db.prisma.audit_logs.create = async () => {
      throw new Error('audit store unavailable');
    };
    const before = JSON.stringify(db.tables);

    await expect(
      quarantine.assignSchool(subjectActor, QUARANTINED, assignSchool),
    ).rejects.toThrow('audit store unavailable');
    expect(JSON.stringify(db.tables)).toBe(before);
  });
});
