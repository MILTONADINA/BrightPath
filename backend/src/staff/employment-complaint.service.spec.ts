import { BadRequestException, ConflictException } from '@nestjs/common';
import { EmploymentComplaintService } from './employment-complaint.service';
import {
  CreateEmploymentComplaintDto,
  ListEmploymentComplaintsQueryDto,
} from './dto/employment-complaint.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const OTHER_STAFF = '34343434-3434-4343-8343-343434343434';
const USER = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const CASE_ID = '66666666-6666-4666-8666-666666666666';
const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

function dto(over: Record<string, unknown> = {}) {
  return Object.assign(new CreateEmploymentComplaintDto(), {
    intent_id: INTENT,
    category: 'workplace_grievance',
    allegation_ref: 'hr-allegation-ref-9',
    ...over,
  });
}

function build(
  opts: {
    complainant?: unknown;
    existing?: Record<string, unknown> | null;
    rows?: unknown[];
  } = {},
) {
  // Only the tables this path may touch exist: a finding, sanction or external-report
  // write would reach for a missing table and fail the test.
  const tx = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.complainant === undefined
            ? { id: STAFF, organization_id: ORG }
            : opts.complainant,
        ),
    },
    employment_complaints: {
      findFirst: jest.fn().mockResolvedValue(opts.existing ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          Promise.resolve({
            id: CASE_ID,
            status: 'received',
            received_on: new Date('2026-11-10T00:00:00.000Z'),
            ...data,
          }),
        ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma: any = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
    employment_complaints: {
      findMany: jest.fn().mockResolvedValue(opts.rows ?? []),
    },
  };
  return { service: new EmploymentComplaintService(prisma), tx, prisma };
}

describe('FR-003 complaint intake: one case per intent and the supervisor minimum', () => {
  it('files one case for an intake intent and writes only the case and its audit row', async () => {
    const { service, tx } = build();
    const created = await service.submit(TENANT, dto(), USER);
    expect(created).toMatchObject({
      id: CASE_ID,
      category: 'workplace_grievance',
    });
    expect(Object.keys(tx).sort()).toEqual([
      'audit_logs',
      'employment_complaints',
      'staff',
    ]);
    expect(tx.employment_complaints.create.mock.calls[0][0].data).toMatchObject(
      {
        tenant_id: TENANT,
        organization_id: ORG,
        complainant_staff_id: STAFF,
        intent_id: INTENT,
      },
    );
    expect(tx.audit_logs.create.mock.calls[0][0].data.changes).toEqual({
      category: 'workplace_grievance',
    });
  });

  it('keeps one case identity when the same complainant repeats the same intent', async () => {
    const stored = {
      id: CASE_ID,
      complainant_staff_id: STAFF,
      intent_id: INTENT,
    };
    const { service, tx } = build({ existing: stored });
    await expect(service.submit(TENANT, dto(), USER)).resolves.toBe(stored);
    expect(tx.employment_complaints.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('refuses reuse of an intake intent by a different complainant', async () => {
    const stored = {
      id: CASE_ID,
      complainant_staff_id: OTHER_STAFF,
      intent_id: INTENT,
    };
    const { service, tx } = build({ existing: stored });
    await expect(service.submit(TENANT, dto(), USER)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.employment_complaints.create).not.toHaveBeenCalled();
  });

  it('refuses intake from an actor with no staff record', async () => {
    const { service, tx } = build({ complainant: null });
    await expect(service.submit(TENANT, dto(), USER)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(tx.employment_complaints.create).not.toHaveBeenCalled();
  });

  it('shows a supervisor only the permitted minimum of each case', async () => {
    const row = {
      id: CASE_ID,
      tenant_id: TENANT,
      organization_id: ORG,
      complainant_staff_id: STAFF,
      category: 'conduct_concern',
      allegation_ref: 'secret-ref',
      status: 'received',
      received_on: new Date('2026-11-10T00:00:00.000Z'),
    };
    const { service } = build({ rows: [row] });
    const page = await service.listForSupervisor(
      TENANT,
      TENANT_SCOPE,
      Object.assign(new ListEmploymentComplaintsQueryDto(), {}),
    );
    expect(page).toEqual({
      items: [{ id: CASE_ID, received_on: '2026-11-10', status: 'received' }],
    });
    expect(JSON.stringify(page)).not.toMatch(
      /secret-ref|conduct_concern|complainant/,
    );
  });

  it('pages at most 100 cases and limits the query to the actor school scope', async () => {
    const { service, prisma } = build();
    await service.listForSupervisor(
      TENANT,
      { tenantWide: false, organizationIds: [ORG] },
      Object.assign(new ListEmploymentComplaintsQueryDto(), {
        limit: 100,
        offset: 200,
      }),
    );
    const args = prisma.employment_complaints.findMany.mock.calls[0][0];
    expect(args.take).toBe(100);
    expect(args.skip).toBe(200);
    expect(args.where).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [ORG] },
    });
  });

  it('shows no cases when the actor scope covers no school', async () => {
    const { service, prisma } = build();
    await service.listForSupervisor(
      TENANT,
      { tenantWide: false, organizationIds: [] },
      new ListEmploymentComplaintsQueryDto(),
    );
    expect(
      prisma.employment_complaints.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: { in: [] },
    });
  });
});
