import type { PrismaService } from '../prisma/prisma.service';
import {
  assertIdentifierOnly,
  LOCALE_POLICY_AUDIT_EVENTS,
} from './locale-policy-audit.helper';
import {
  actorInSchool,
  levelBody,
  mockPrisma,
  SCHOOL,
  structureRow,
  TENANT,
  withSchoolAndVariant,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';

/**
 * FR-004 (BP-AUDIT-WRITE-001, BP-GLOBAL-AC-007): every protected mutation writes
 * its audit fact on the same transaction client as the effect, with opaque
 * identifiers only.
 */
pinToday();

describe('FR-004 atomic, identifier-only audit', () => {
  it('names every audit event the spec requires', () => {
    for (const event of [
      'academic.level.superseded',
      'academic.subject.created',
      'academic.subject.superseded',
      'academic.subject.archived',
      'privacy.case.opened',
      'privacy.case.reconciled',
      'privacy.erasure.planned',
      'privacy.erasure.item.completed',
      'privacy.erasure.item.failed',
      'privacy.erasure.item.excepted',
      'privacy.erasure.case.completed',
      'privacy.hold.applied',
      'privacy.hold.released',
      'safeguarding.cross_domain.denied',
    ]) {
      expect(LOCALE_POLICY_AUDIT_EVENTS).toContain(event);
    }
  });

  it('refuses a change key that could carry personal data', () => {
    expect(() =>
      assertIdentifierOnly({ version_no: 1, prior_version_id: 'x' }),
    ).not.toThrow();
    for (const key of [
      'name',
      'student_name',
      'email',
      'subject_identifier',
      'authority_evidence_ref',
      'token',
    ]) {
      expect(() => assertIdentifierOnly({ [key]: 'v' })).toThrow();
    }
  });

  it('writes the level-structure audit fact inside the effect transaction', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.create.mockResolvedValue(structureRow());
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await service.create(actorInSchool(), levelBody());
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        action: 'academic.level.created',
        resource_type: 'academic_level_structure',
        status: 'success',
      }),
    });
    const changes = db.audit_logs.create.mock.calls[0][0].data
      .changes as Record<string, unknown>;
    expect(Object.keys(changes).sort()).toEqual([
      'schema_variant_id',
      'version_no',
    ]);
  });

  it('writes no audit fact when the effect is refused', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.count.mockResolvedValue(1);
    const service = new LocalePolicyLevelStructureService(
      db as unknown as PrismaService,
    );
    await expect(
      service.create(actorInSchool(), levelBody()),
    ).rejects.toBeDefined();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });
});
