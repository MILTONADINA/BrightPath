import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { assertDocumentRelatedEntity } from './document-related-entity.helper';
import { double } from '../../test/support/test-double';

const TENANT = 't1';
const ACTOR = 'u1';
const ID = '11111111-1111-1111-1111-111111111111';

function prismaWith(
  roles: Array<{ role: string; organization_id: string | null }>,
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    students: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    courses: { findFirst: jest.fn().mockResolvedValue({ id: ID }) },
    subjects: { findFirst: jest.fn() },
    lms_assignments: { findFirst: jest.fn() },
  };
}
const asPrisma = (p: ReturnType<typeof prismaWith>) => double<PrismaService>(p);

describe('assertDocumentRelatedEntity — unresolved school', () => {
  it('refuses a school-scoped caller when the record has no resolvable school', async () => {
    const p = prismaWith([{ role: 'hod', organization_id: 'school-a' }]);
    p.subjects.findFirst.mockResolvedValue({ departments: null });
    await expect(
      assertDocumentRelatedEntity(asPrisma(p), TENANT, ACTOR, {
        related_entity_type: 'subject',
        related_entity_id: ID,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('lets a tenant-wide caller label a record with no resolvable school', async () => {
    const p = prismaWith([{ role: 'admin', organization_id: null }]);
    p.subjects.findFirst.mockResolvedValue({ departments: null });
    await expect(
      assertDocumentRelatedEntity(asPrisma(p), TENANT, ACTOR, {
        related_entity_type: 'subject',
        related_entity_id: ID,
      }),
    ).resolves.toBeUndefined();
  });

  it('still lets a school-scoped caller use a tenant-wide course', async () => {
    const p = prismaWith([{ role: 'hod', organization_id: 'school-a' }]);
    await expect(
      assertDocumentRelatedEntity(asPrisma(p), TENANT, ACTOR, {
        related_entity_type: 'course',
        related_entity_id: ID,
      }),
    ).resolves.toBeUndefined();
  });

  it('refuses a caller with no authorizing role row', async () => {
    const p = prismaWith([{ role: 'student', organization_id: null }]);
    await expect(
      assertDocumentRelatedEntity(asPrisma(p), TENANT, ACTOR, {
        related_entity_type: 'course',
        related_entity_id: ID,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
