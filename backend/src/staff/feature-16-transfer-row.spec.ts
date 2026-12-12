/**
 * Feature 16 whole-row proof for FR-018 (BP-EMPLOYMENT-TRANSFER-001,
 * scenario BP-EMPLOYMENT-TRANSFER-AC-001).
 *
 * Two halves on production code: the staff PATCH payload builder (a changed
 * department carries no terms, compensation or employing school), and the
 * EmploymentTransferService over one stateful store whose unknown models
 * throw, so a staff, salary or payroll write from a transfer fails the test.
 */
import { Test } from '@nestjs/testing';
import { UpdateStaffDto } from './dto/update-staff.dto';
import { EmploymentTransferRecordDto } from './dto/employment-transfer.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { buildStaffUpdateData } from './staff-update.helper';
import { EmploymentTransferService } from './employment-transfer.service';
import { ErrorCode } from '../common/errors/error-codes';

type Row = Record<string, unknown>;

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SOURCE = '00000000-0000-4000-8000-0000000000b1';
const DEST = '00000000-0000-4000-8000-0000000000b2';
const STAFF = '00000000-0000-4000-8000-0000000000e1';
const HR = '00000000-0000-4000-8000-0000000000c1';

let n = 0;
const intent = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function world() {
  const roles: Row[] = [{ role: 'admin', organization_id: SOURCE }];
  const policies: Row[] = [];
  const transfers: Row[] = [];
  const writes: string[] = [];
  let seq = 0;
  const db: Record<string, unknown> = {
    staff: {
      findFirst: async ({ where }: { where: Row }) =>
        where.id === STAFF ? { id: STAFF, organization_id: SOURCE } : null,
    },
    organizations: {
      findFirst: async ({ where }: { where: Row }) =>
        where.id === DEST ? { id: DEST } : null,
    },
    user_roles: { findMany: async () => roles.map((r) => ({ ...r })) },
    employment_policy_versions: {
      findFirst: async ({ where }: { where: Row }) =>
        policies.find(
          (p) =>
            p.organization_id === where.organization_id &&
            p.policy_kind === where.policy_kind,
        ) ?? null,
    },
    employment_transfers: {
      findFirst: async ({ where }: { where: Row }) => {
        const hits = transfers.filter(
          (t) =>
            t.tenant_id === where.tenant_id &&
            t.organization_id === where.organization_id &&
            (where.intent_id === undefined ||
              t.intent_id === where.intent_id) &&
            (where.staff_id === undefined || t.staff_id === where.staff_id),
        );
        return hits[hits.length - 1] ?? null;
      },
      create: async ({ data }: { data: Row }) => {
        writes.push('employment_transfers.create');
        const row = { id: `transfer-${++seq}`, ...data };
        transfers.push(row);
        return row;
      },
    },
    audit_logs: {
      create: async ({ data }: { data: Row }) => {
        writes.push('audit_logs.create');
        return data;
      },
    },
  };
  const proxy: unknown = new Proxy(db, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      if (prop === '$transaction')
        return async (fn: (tx: unknown) => Promise<unknown>) => fn(proxy);
      // Nest probes a provider value for thenables; a double is not one.
      if (prop === 'then') return undefined;
      throw new Error(`transfer touched an unexpected model: ${String(prop)}`);
    },
  });
  return { prisma: proxy, roles, policies, transfers, writes };
}

const dto = (extra: Row = {}) =>
  Object.assign(new EmploymentTransferRecordDto(), {
    intent_id: intent(),
    destination_organization_id: DEST,
    jurisdiction: 'KE',
    effective_date: '2027-01-04',
    effective_terms_ref: 'terms/dest-v2',
    ...extra,
  });

const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

describe('feature 16 transfer row (US-16.5)', () => {
  it('feature 16 BP-EMPLOYMENT-TRANSFER-001 FR-018: changing a department identifier moves no terms, compensation or employing school, and a transfer is its own record that needs current source and destination authority, consent or a legal requirement and both published policies, keeping prior history linked', async () => {
    // Under the active profile a department or school edit on the staff row is
    // refused before any write, so it cannot carry terms or pay with it.
    for (const edit of [
      { department: 'Sciences' },
      { organization_id: DEST },
      { department: 'Sciences', salary: '90000.00' },
    ]) {
      let refused: unknown;
      try {
        buildStaffUpdateData(Object.assign(new UpdateStaffDto(), edit));
      } catch (error) {
        refused = error;
      }
      expect(refused).toMatchObject({
        code: ErrorCode.STAFF_DATA_CLASS_NOT_ADMITTED,
      });
    }

    const w = world();
    const mod = await Test.createTestingModule({
      providers: [
        EmploymentTransferService,
        { provide: PrismaService, useValue: w.prisma },
      ],
    }).compile();
    const svc = mod.get(EmploymentTransferService);

    // Authority only at the source, no consent, no policies: every unmet gate
    // is listed and nothing is written.
    await expect(
      svc.record(
        STAFF,
        TENANT,
        TENANT_SCOPE,
        dto(),
        HR,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.EMPLOYMENT_TRANSFER_GATES_MISSING,
      details: {
        missing_gates: [
          'destination_authority_current',
          'consent_or_legal_requirement',
          'source_transfer_policy_published',
          'destination_transfer_policy_published',
        ],
      },
    });
    expect(w.writes).toEqual([]);

    // Unverified consent does not count.
    w.roles.push({ role: 'admin', organization_id: DEST });
    for (const org of [SOURCE, DEST])
      w.policies.push({
        id: `policy-${org}`,
        organization_id: org,
        policy_kind: 'transfer',
      });
    await expect(
      svc.record(
        STAFF,
        TENANT,
        TENANT_SCOPE,
        dto({ consent_ref: 'consent/e1' }),
        HR,
      ),
    ).rejects.toMatchObject({
      details: { missing_gates: ['consent_or_legal_requirement'] },
    });

    const scope = TENANT_SCOPE;
    const first = (await svc.record(
      STAFF,
      TENANT,
      scope,
      dto({ consent_ref: 'consent/e1', consent_verified: true }),
      HR,
    )) as { transfer: Row; effect: Row };
    expect(first.effect).toEqual({
      employingSchoolChanged: false,
      termsChanged: false,
      compensationChanged: false,
    });
    expect(first.transfer).toMatchObject({
      organization_id: SOURCE,
      destination_organization_id: DEST,
      effective_terms_ref: 'terms/dest-v2',
      consent_ref: 'consent/e1',
      consent_verified: true,
      source_policy_version_id: `policy-${SOURCE}`,
      destination_policy_version_id: `policy-${DEST}`,
      prior_transfer_id: null,
      recorded_by: HR,
    });

    // A later transfer links the earlier one; the earlier record is unchanged.
    const before = { ...w.transfers[0] };
    const second = (await svc.record(
      STAFF,
      TENANT,
      scope,
      dto({
        legal_requirement_ref: 'law/secondment',
        effective_date: '2027-06-01',
      }),
      HR,
    )) as { transfer: Row };
    expect(second.transfer.prior_transfer_id).toBe(first.transfer.id);
    expect(w.transfers[0]).toEqual(before);
    expect(w.writes).toEqual([
      'employment_transfers.create',
      'audit_logs.create',
      'employment_transfers.create',
      'audit_logs.create',
    ]);
  });
});
