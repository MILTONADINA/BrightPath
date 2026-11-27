import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { UserRole } from '../../auth/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductWitnessStatementService } from './conduct-witness-statement.service';
import { hashedCaseReference } from './conduct-purpose-access.helper';

/**
 * FR-005 (BP-BLUEPRINT-0738-001): witness statements sit in their own purpose
 * partition. A wrong-purpose request is denied (403 PURPOSE_NOT_GRANTED), the
 * denial log carries a hashed case reference only, and a granted read is
 * predicated on tenant and school, paginated and audited.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const PRINCIPAL = '00000000-0000-4000-8000-000000000002';
const SCHOOL = '00000000-0000-4000-8000-00000000000a';
const CASE_ID = '00000000-0000-4000-8000-0000000000c1';
const NOW = new Date('2026-11-12T08:00:00Z');

function grant(partition: string) {
  return {
    partition,
    principal_id: PRINCIPAL,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    expires_at: null,
  };
}

function hearing(id: string, day: number) {
  return {
    id,
    created_at: new Date(Date.UTC(2026, 10, day, 9)),
    hearing_date: new Date(Date.UTC(2026, 10, day)),
    witness_statements: [{ statement: `statement ${day}` }],
  };
}

function build(
  grants: unknown[],
  caseRow: unknown = undefined,
  hearings: unknown[] = [],
) {
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: UserRole.ADMIN, organization_id: SCHOOL }]),
    },
    conduct_purpose_grants: { findMany: jest.fn().mockResolvedValue(grants) },
    behavior_incidents: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          caseRow === undefined
            ? {
                id: CASE_ID,
                witnesses: 'Intake witness note',
                students: { organization_id: SCHOOL },
              }
            : caseRow,
        ),
    },
    disciplinary_hearings: { findMany: jest.fn().mockResolvedValue(hearings) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const service = new ConductWitnessStatementService(
    prisma as unknown as PrismaService,
  );
  return { prisma, service };
}

describe('FR-005 witness statements purpose partition', () => {
  afterEach(() => jest.restoreAllMocks());

  it('answers 404 for a case outside the caller tenant or schools', async () => {
    const { prisma, service } = build([grant('witness')], null);
    await expect(
      service.listWitnessStatements(TENANT, PRINCIPAL, CASE_ID, {}, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where = prisma.behavior_incidents.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: CASE_ID,
      tenant_id: TENANT,
      students: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
    });
  });

  it('denies a wrong-purpose request and logs only a hashed case reference', async () => {
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { prisma, service } = build([grant('allegation')]);
    const attempt = service.listWitnessStatements(
      TENANT,
      PRINCIPAL,
      CASE_ID,
      {},
      NOW,
    );
    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toMatchObject({
      response: { code: 'PURPOSE_NOT_GRANTED' },
    });
    expect(prisma.disciplinary_hearings.findMany).not.toHaveBeenCalled();
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).toContain(hashedCaseReference(CASE_ID));
    expect(logged).toContain('"purpose":"witness"');
    expect(logged).not.toContain(CASE_ID);
    expect(logged).not.toContain('Intake witness note');
  });

  it('discloses witness statements to the exact witness grant, scoped and audited', async () => {
    const { prisma, service } = build([grant('witness')], undefined, [
      hearing('00000000-0000-4000-8000-0000000000d1', 3),
    ]);
    const page = await service.listWitnessStatements(
      TENANT,
      PRINCIPAL,
      CASE_ID,
      {},
      NOW,
    );
    expect(page.case_id).toBe(CASE_ID);
    expect(page.incident_witnesses).toBe('Intake witness note');
    expect(page.items[0]).toEqual({
      hearing_id: '00000000-0000-4000-8000-0000000000d1',
      hearing_date: '2026-11-03',
      statements: [{ statement: 'statement 3' }],
    });
    const args = prisma.disciplinary_hearings.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: TENANT,
      incident_id: CASE_ID,
      behavior_incidents: {
        tenant_id: TENANT,
        students: { tenant_id: TENANT, organization_id: SCHOOL },
      },
    });
    expect(args.take).toBe(26);
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        action: 'conduct.witness.disclosed',
        school_id: SCHOOL,
      }),
    });
  });

  it('pages with a keyset cursor and sends the intake note on the first page only', async () => {
    const rows = [
      hearing('00000000-0000-4000-8000-0000000000d1', 5),
      hearing('00000000-0000-4000-8000-0000000000d2', 4),
    ];
    const { service } = build([grant('witness')], undefined, rows);
    const first = await service.listWitnessStatements(
      TENANT,
      PRINCIPAL,
      CASE_ID,
      { limit: 1 },
      NOW,
    );
    expect(first.items).toHaveLength(1);
    expect(first.next_cursor).toEqual(expect.any(String));
    const second = await service.listWitnessStatements(
      TENANT,
      PRINCIPAL,
      CASE_ID,
      { limit: 1, cursor: first.next_cursor as string },
      NOW,
    );
    expect(second.incident_witnesses).toBeNull();
  });
});
