import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductCaseListService } from './conduct-case-list.service';
import { ConductWitnessStatementService } from './conduct-witness-statement.service';

/**
 * US-60.3 (BP-BLUEPRINT-0741-AC-001, 0738-AC-001): school-admin and guardian
 * roles do not see every partition. Protected partitions need their exact
 * current purpose grants, only granted partitions are returned, and witness
 * statements are refused through general incident access.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const CASE_ID = '00000000-0000-4000-8000-0000000000c1';
const NOW = new Date('2026-11-12T08:00:00Z');

function grant(partition: string, expiresAt: Date | null = null) {
  return {
    partition,
    principal_id: PRINCIPAL,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    expires_at: expiresAt,
  };
}

function prismaWith(
  roles: { role: string; organization_id: string | null }[],
  grants: unknown[],
) {
  return {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    conduct_purpose_grants: { findMany: jest.fn().mockResolvedValue(grants) },
    behavior_incidents: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: CASE_ID,
          created_at: new Date('2026-11-01T08:00:00Z'),
          students: { organization_id: SCHOOL },
          conduct_allegations: [],
        },
      ]),
      findFirst: jest.fn().mockResolvedValue({
        id: CASE_ID,
        witnesses: 'Witness A',
        students: { organization_id: SCHOOL },
      }),
    },
    disciplinary_hearings: { findMany: jest.fn().mockResolvedValue([]) },
    audit_logs: { create: jest.fn() },
  };
}

describe('US-60.3 separate versioned records and partitioned access', () => {
  it('a tenant-wide school administrator without purpose grants sees no case', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.ADMIN, organization_id: null }],
      [],
    );
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(page.items).toEqual([]);
  });

  it('a guardian role is not a discipline reader and is refused', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.PARENT, organization_id: SCHOOL }],
      [grant('allegation')],
    );
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.listCases(TENANT, PRINCIPAL, {}, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns only the granted partitions and withholds the rest by class name', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.ADMIN, organization_id: SCHOOL }],
      [grant('allegation')],
    );
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    const [row] = (await service.listCases(TENANT, PRINCIPAL, {}, NOW)).items;
    expect(row.granted_partitions).toEqual(['allegation']);
    expect(row.withheld_partitions).toEqual([
      'witness',
      'protected_evidence',
      'safeguarding',
      'appeal',
      'outcome',
    ]);
    // Minimum disclosure: no narrative, witness, evidence or outcome content.
    expect(JSON.stringify(row)).not.toMatch(/narrative|Witness A|evidenceIds/);
  });

  it('an expired grant grants nothing', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.ADMIN, organization_id: SCHOOL }],
      [grant('witness', new Date('2026-11-01T00:00:00Z'))],
    );
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    const page = await service.listCases(TENANT, PRINCIPAL, {}, NOW);
    expect(page.items).toEqual([]);
  });

  it('holding one purpose never implies another', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.ADMIN, organization_id: SCHOOL }],
      [grant('appeal')],
    );
    const service = new ConductCaseListService(
      prisma as unknown as PrismaService,
    );
    const [row] = (await service.listCases(TENANT, PRINCIPAL, {}, NOW)).items;
    expect(row.granted_partitions).toEqual(['appeal']);
    expect(row.withheld_partitions).toContain('witness');
    expect(row.withheld_partitions).toContain('safeguarding');
  });

  it('witness statements requested through general incident access are denied', async () => {
    const prisma = prismaWith(
      [{ role: UserRole.ADMIN, organization_id: SCHOOL }],
      [grant('allegation'), grant('protected_evidence')],
    );
    const service = new ConductWitnessStatementService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.listWitnessStatements(TENANT, PRINCIPAL, CASE_ID, {}, NOW),
    ).rejects.toMatchObject({
      response: {
        code: 'PURPOSE_NOT_GRANTED',
        capability: 'conduct_purpose_witness',
      },
    });
    expect(prisma.disciplinary_hearings.findMany).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });
});
