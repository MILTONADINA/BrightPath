import { Prisma } from '@prisma/client';
import { EmploymentEvidenceService } from './employment-evidence.service';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const SCOPE = { tenantWide: false, organizationIds: [ORG] };
const INV = 'inv-1';
const ACTOR = 'user-1';

const dto = {
  intent_id: 'idem-test-1',
  item_kind: 'note',
  evidence_version_ref: 'ver-1',
  provenance_ref: 'prov-1',
} as never;

function harness(investigation: Record<string, unknown> | null) {
  const tx: Record<string, { findFirst: jest.Mock; create?: jest.Mock }> = {
    employment_investigations: {
      findFirst: jest.fn().mockResolvedValue(investigation),
    },
    staff: {
      findFirst: jest.fn(
        async ({ where }: { where: { id?: string; user_id?: string } }) => {
          if (where.id) return { id: 'staff-1', organization_id: ORG };
          if (where.user_id === ACTOR) return { id: 'inv-staff' };
          return null;
        },
      ),
    },
    employment_evidence_items: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({ id: 'item-1', ...data })),
    },
    audit_logs: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma: any = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  return { service: new EmploymentEvidenceService(prisma), tx, prisma };
}

const investigation = {
  id: INV,
  staff_id: 'staff-1',
  organization_id: ORG,
  investigator_staff_id: 'inv-staff',
  complaint_id: null,
};

describe('EmploymentEvidenceService.record', () => {
  it('appends an item for the assigned investigator in the school', async () => {
    const { service, tx } = harness(investigation);
    const item = await service.record(INV, TENANT, SCOPE, dto, ACTOR);
    expect(item).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      investigation_id: INV,
      intent_id: 'idem-test-1',
      recorded_by: ACTOR,
    });
    expect(tx.employment_investigations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: INV, tenant_id: TENANT } }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          school_id: ORG,
          action: 'employment_investigation.item_recorded',
          resource_id: 'staff-1',
        }),
      }),
    );
  });

  it('returns the same item on replay and refuses a different body', async () => {
    const stored = {
      investigation_id: INV,
      item_kind: 'note',
      evidence_version_ref: 'ver-1',
      provenance_ref: 'prov-1',
    };
    const same = harness(investigation);
    same.tx.employment_evidence_items.findFirst.mockResolvedValue(stored);
    await expect(
      same.service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).resolves.toBe(stored);

    const other = harness(investigation);
    other.tx.employment_evidence_items.findFirst.mockResolvedValue({
      ...stored,
      provenance_ref: 'other',
    });
    await expect(
      other.service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('different item');
  });

  it('hides a missing or out-of-scope investigation and a non-investigator', async () => {
    await expect(
      harness(null).service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('Investigation not found');
    const outside = harness(investigation);
    outside.tx.staff.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string } }) =>
        where.id ? null : { id: 'inv-staff' },
    );
    await expect(
      outside.service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('Investigation not found');
    const stranger = harness(investigation);
    stranger.tx.staff.findFirst.mockImplementation(
      async ({ where }: { where: { id?: string } }) =>
        where.id
          ? { id: 'staff-1', organization_id: ORG }
          : { id: 'someone-else' },
    );
    await expect(
      stranger.service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('assigned investigator');
  });

  it('checks the complaint case role and maps a unique violation', async () => {
    const linked = harness({ ...investigation, complaint_id: 'case-1' });
    await expect(
      linked.service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toBeTruthy();

    const { service, prisma } = harness(investigation);
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('already recorded');
    prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.record(INV, TENANT, SCOPE, dto, ACTOR),
    ).rejects.toThrow('db down');
  });
});
