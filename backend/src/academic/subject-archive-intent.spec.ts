import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { createFakeDb } from './academic-version-test-db';
import { SubjectDefinitionsService } from './subject-definitions.service';
import type { SubjectActor } from './subject-definition-scope.helper';
import type {
  ArchiveSubjectDefinitionDto,
  CreateSubjectDefinitionDto,
} from './dto/subject-definition.dto';

/**
 * FR-003 (BP-GLOBAL-AC-004): the subject archive is a ZERO_OR_ONE intent
 * contract bound to the catalogue operation, the intent id, the acting
 * principal and the exact subject. A retry returns the first effect; a reuse
 * for another principal or subject is refused and writes nothing.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const OTHER_ACTOR = '66666666-6666-4666-8666-666666666666';
const I = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

const actor = (actorUserId: string): SubjectActor => ({
  tenantId: TENANT,
  actorUserId,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
});

function createDto(
  overrides: Partial<CreateSubjectDefinitionDto> = {},
): CreateSubjectDefinitionDto {
  return {
    intent_id: I(1),
    organization_id: SCHOOL,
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
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  const service = moduleRef.get(SubjectDefinitionsService);
  db.tables.organizations.push({ id: SCHOOL, tenant_id: TENANT });
  return { db, service };
}

const archiveAudits = (db: ReturnType<typeof createFakeDb>) =>
  db.tables.audit_logs.filter(
    (row) => row.action === 'academic.subject.archived',
  );

describe('subject archive intent contract (feature-24 FR-003)', () => {
  it('FR-003: a retry with the same intent, actor and subject returns the first effect and writes no second audit fact', async () => {
    const { db, service } = await setup();
    const created = await service.create(actor(ACTOR), createDto());
    const first = await service.archive(actor(ACTOR), created.id, {
      intent_id: I(2),
    } as ArchiveSubjectDefinitionDto);
    const snapshot = JSON.stringify(db.tables.subjects);

    const retry = await service.archive(actor(ACTOR), created.id, {
      intent_id: I(2),
    } as ArchiveSubjectDefinitionDto);

    expect(retry).toEqual(first);
    expect(retry.status).toBe('archived');
    expect(JSON.stringify(db.tables.subjects)).toBe(snapshot);
    expect(archiveAudits(db)).toHaveLength(1);
  });

  it('FR-003: the same intent id replayed by another principal is a conflict and changes nothing', async () => {
    const { db, service } = await setup();
    const created = await service.create(actor(ACTOR), createDto());
    await service.archive(actor(ACTOR), created.id, {
      intent_id: I(3),
    } as ArchiveSubjectDefinitionDto);
    const snapshot = JSON.stringify(db.tables.subjects);

    await expect(
      service.archive(actor(OTHER_ACTOR), created.id, {
        intent_id: I(3),
      } as ArchiveSubjectDefinitionDto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(JSON.stringify(db.tables.subjects)).toBe(snapshot);
    expect(archiveAudits(db)).toHaveLength(1);
  });

  it('FR-003: an intent already used to archive one subject cannot archive a different subject', async () => {
    const { db, service } = await setup();
    const first = await service.create(actor(ACTOR), createDto());
    const second = await service.create(
      actor(ACTOR),
      createDto({ intent_id: I(4), code: 'MATH102' }),
    );
    await service.archive(actor(ACTOR), first.id, {
      intent_id: I(5),
    } as ArchiveSubjectDefinitionDto);
    const snapshot = JSON.stringify(db.tables.subjects);

    await expect(
      service.archive(actor(ACTOR), second.id, {
        intent_id: I(5),
      } as ArchiveSubjectDefinitionDto),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(JSON.stringify(db.tables.subjects)).toBe(snapshot);
    expect(db.tables.subjects.find((row) => row.id === second.id)?.status).toBe(
      'active',
    );
  });

  it('FR-003: a new intent on an already archived subject is still refused as already archived', async () => {
    const { service } = await setup();
    const created = await service.create(actor(ACTOR), createDto());
    await service.archive(actor(ACTOR), created.id, {
      intent_id: I(6),
    } as ArchiveSubjectDefinitionDto);

    await expect(
      service.archive(actor(ACTOR), created.id, {
        intent_id: I(7),
      } as ArchiveSubjectDefinitionDto),
    ).rejects.toThrow('Subject is already archived');
  });
});
