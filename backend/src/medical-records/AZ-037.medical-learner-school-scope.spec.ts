import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { MedicalRecordsService } from './medical-records.service';
import { MedicalRecordsReadController } from './medical-records-read.controller';
import { MedicalRecordsController } from './medical-records.controller';

/**
 * AZ-037 regression guard (refuted on 2026-12-04): a nurse/admin of school A
 * names a school-B learner by id on every medical-record route. The fake Prisma
 * EVALUATES the where the service builds (tenant, learner and the nested
 * `students` relation with its school leaf), so the guard is the real predicate,
 * not a mocked outcome.
 */
const TENANT = '20000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '20000000-0000-4000-8000-000000000002';
const STUDENT_A = '10000000-0000-4000-8000-00000000000a';
const STUDENT_B = '10000000-0000-4000-8000-00000000000b';
const SCHOOL_A = '30000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '30000000-0000-4000-8000-00000000000b';
const NURSE_A = { tenantWide: false, organizationIds: [SCHOOL_A] };

type Row = Record<string, unknown>;

const students: Row[] = [
  { id: STUDENT_A, tenant_id: TENANT, organization_id: SCHOOL_A },
  { id: STUDENT_B, tenant_id: TENANT, organization_id: SCHOOL_B },
];
const records: Row[] = [
  { id: 'rec-a', tenant_id: TENANT, student_id: STUDENT_A, blood_group: 'O+' },
  { id: 'rec-b', tenant_id: TENANT, student_id: STUDENT_B, blood_group: 'B-' },
];

/** Evaluates equality, `in`, `not`, and the singular `students` relation. */
function matches(row: Row, where: Row | undefined, table: string): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, condition]) => {
    if (table === 'records' && key === 'students') {
      const student = students.find((s) => s.id === row.student_id);
      return !!student && matches(student, condition as Row, 'students');
    }
    const value = row[key];
    if (condition === null || typeof condition !== 'object') {
      return value === condition;
    }
    const filter = condition as Row;
    if (Array.isArray(filter.in)) return filter.in.includes(value);
    if ('not' in filter) return value !== filter.not;
    throw new Error(`unsupported filter ${table}.${key}`);
  });
}

function createSubject() {
  const writes: string[] = [];
  const pick = (where: Row) =>
    records.filter((r) => matches(r, where, 'records'));
  const prisma: any = {
    students: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          students.find((s) => matches(s, where, 'students')) ?? null,
        ),
      ),
    },
    student_medical_records: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(pick(where)[0] ?? null),
      ),
      findMany: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(pick(where)),
      ),
      count: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(pick(where).length),
      ),
      updateMany: jest.fn(({ where }: { where: Row }) => {
        const count = pick(where).length;
        if (count) writes.push('update');
        return Promise.resolve({ count });
      }),
      deleteMany: jest.fn(({ where }: { where: Row }) => {
        const count = pick(where).length;
        if (count) writes.push('delete');
        return Promise.resolve({ count });
      }),
      create: jest.fn(() => {
        writes.push('create');
        return Promise.resolve({ id: 'rec-new' });
      }),
    },
    audit_logs: {
      create: jest.fn(() => {
        writes.push('audit');
        return Promise.resolve({ id: 'audit-1' });
      }),
    },
    $queryRaw: jest.fn(() => Promise.resolve([])),
  };
  prisma.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(prisma),
  );
  const encryption: any = {};
  const crypto = new MedicalRecordsEncryptionService(prisma, encryption);
  jest.spyOn(crypto, 'encryptRecord').mockImplementation((value) => value);
  jest.spyOn(crypto, 'decryptRecord').mockImplementation((value) => value);
  const service = new MedicalRecordsService(prisma, encryption, crypto);
  return { prisma, service, writes };
}

describe('AZ-037 medical records by learner id across schools', () => {
  it('AZ-037: a school-A nurse cannot read a school-B full record or emergency info (uniform 404)', async () => {
    const { service } = createSubject();
    const unknown = '10000000-0000-4000-8000-0000000000ff';

    const foreign = await service
      .findByStudent(STUDENT_B, TENANT, NURSE_A)
      .catch((e: unknown) => e);
    const missing = await service
      .findByStudent(unknown, TENANT, NURSE_A)
      .catch((e: unknown) => e);
    expect(foreign).toBeInstanceOf(NotFoundException);
    expect(String(foreign)).toBe(String(missing).replace(unknown, STUDENT_B));
    await expect(
      service.getEmergencyInfo(STUDENT_B, TENANT, NURSE_A),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('AZ-037: a school-A nurse cannot update, delete or create a school-B learner record (404, no write, no audit)', async () => {
    const { service, writes } = createSubject();

    await expect(
      service.update(STUDENT_B, TENANT, { blood_group: 'A+' }, NURSE_A),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.remove(STUDENT_B, TENANT, 'actor-1', NURSE_A),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.create(
        { student_id: STUDENT_B, tenant_id: TENANT, blood_group: 'A+' },
        NURSE_A,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(writes).toEqual([]);
  });

  it('AZ-037: the directory and statistics of a school-A nurse never include a school-B learner', async () => {
    const { service } = createSubject();

    const page = await service.findAll(TENANT, {}, NURSE_A);
    expect(page.items.map((r: Row) => r.student_id)).toEqual([STUDENT_A]);
    const stats = await service.getStatistics(TENANT, NURSE_A);
    expect(stats.totalRecords).toBe(1);
  });

  it('AZ-037: a foreign tenant cannot reach the learner even with tenant-wide scope', async () => {
    const { service } = createSubject();
    await expect(
      service.findByStudent(STUDENT_A, OTHER_TENANT, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('AZ-037: a caller with no medical-role school scope is 403 before any read', async () => {
    const { prisma, service } = createSubject();
    const empty = { tenantWide: false, organizationIds: [] };

    await expect(
      service.findByStudent(STUDENT_A, TENANT, empty),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.findByStudent(STUDENT_A, TENANT, undefined),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student_medical_records.findFirst).not.toHaveBeenCalled();
  });

  it('AZ-037: only admin, nurse and principal are admitted to any medical-record route', () => {
    const reflector = new Reflector();
    const allowed = [UserRole.ADMIN, UserRole.NURSE, UserRole.PRINCIPAL];
    const readRoles = reflector.get<string[]>(
      ROLES_KEY,
      MedicalRecordsReadController,
    );
    expect(readRoles).toEqual(allowed);
    const write = MedicalRecordsController.prototype;
    for (const handler of [write.create, write.update, write.remove]) {
      expect(reflector.get<string[]>(ROLES_KEY, handler)).toEqual(allowed);
    }
    for (const role of [UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT]) {
      expect(readRoles).not.toContain(role);
    }
  });

  it('AZ-037: an in-scope nurse reads, emergency-reads and updates their own learner', async () => {
    const { service, writes } = createSubject();

    await expect(
      service.findByStudent(STUDENT_A, TENANT, NURSE_A),
    ).resolves.toEqual(expect.objectContaining({ student_id: STUDENT_A }));
    await expect(
      service.getEmergencyInfo(STUDENT_A, TENANT, NURSE_A),
    ).resolves.toEqual(expect.objectContaining({ blood_group: 'O+' }));
    await service.update(STUDENT_A, TENANT, { blood_group: 'O+' }, NURSE_A);
    expect(writes).toEqual(['update']);
  });
});
