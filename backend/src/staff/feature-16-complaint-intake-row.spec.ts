/**
 * Feature 16 whole-row proof for FR-003 (BP-EMPLOYMENT-COMPLAINT-INTAKE-001,
 * scenario BP-EMPLOYMENT-COMPLAINT-INTAKE-AC-001).
 *
 * Runs the production EmploymentComplaintService over one stateful store with
 * Prisma filter semantics. Any model other than staff, employment_complaints
 * and audit_logs throws, so a finding, sanction, decision or outbound report
 * written from intake fails the test rather than going unnoticed.
 */
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmploymentComplaintService } from './employment-complaint.service';
import {
  CreateEmploymentComplaintDto,
  ListEmploymentComplaintsQueryDto,
} from './dto/employment-complaint.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

type Row = Record<string, unknown>;

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-0000000000b1';
const SCHOOL_B = '00000000-0000-4000-8000-0000000000b2';
const E1_USER = '00000000-0000-4000-8000-0000000000c1';
const E2_USER = '00000000-0000-4000-8000-0000000000c2';
const INTENT = '00000000-0000-4000-8000-0000000000d1';

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && 'in' in (v as Row))
      return ((v as { in: unknown[] }).in ?? []).includes(row[k]);
    return row[k] === v;
  });
}

function store() {
  const tables: Record<string, Row[]> = {
    staff: [
      {
        id: 'staff-e1',
        tenant_id: TENANT,
        user_id: E1_USER,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      {
        id: 'staff-e2',
        tenant_id: TENANT,
        user_id: E2_USER,
        organization_id: SCHOOL_B,
        deleted_at: null,
      },
    ],
    employment_complaints: [],
    audit_logs: [],
  };
  const touched: string[] = [];
  let seq = 0;
  const model = (name: string) => ({
    findFirst: async ({ where }: { where: Row }) =>
      tables[name].find((r) => matches(r, where)) ?? null,
    findMany: async ({
      where,
      skip,
      take,
    }: {
      where: Row;
      skip?: number;
      take?: number;
    }) =>
      tables[name]
        .filter((r) => matches(r, where))
        .slice(skip ?? 0, (skip ?? 0) + (take ?? 100)),
    create: async ({ data }: { data: Row }) => {
      touched.push(`${name}.create`);
      const row = {
        id: `${name}-${++seq}`,
        status: 'RECEIVED',
        received_on: new Date('2026-12-11T00:00:00.000Z'),
        ...data,
      };
      tables[name].push(row);
      return row;
    },
  });
  const db: Record<string, unknown> = {
    staff: model('staff'),
    employment_complaints: model('employment_complaints'),
    audit_logs: model('audit_logs'),
  };
  db.$transaction = async (fn: (tx: unknown) => Promise<unknown>) => fn(proxy);
  const proxy: unknown = new Proxy(db, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      // Nest probes a provider value for thenables; a double is not one.
      if (prop === 'then') return undefined;
      throw new Error(`intake touched an unexpected model: ${String(prop)}`);
    },
  });
  return { prisma: proxy, tables, touched };
}

describe('feature 16 complaint intake row (US-16.1)', () => {
  it('feature 16 BP-EMPLOYMENT-COMPLAINT-INTAKE-001 FR-003: a protected complaint is one case per intake intent, duplicate intake keeps one case identity, submission writes no finding, sanction or external report, and an ordinary supervisor sees only the permitted minimum in scope', async () => {
    const s = store();
    const mod = await Test.createTestingModule({
      providers: [
        EmploymentComplaintService,
        { provide: PrismaService, useValue: s.prisma },
      ],
    }).compile();
    const svc = mod.get(EmploymentComplaintService);
    const dto = Object.assign(new CreateEmploymentComplaintDto(), {
      intent_id: INTENT,
      category: 'conduct_concern',
      allegation_ref: 'evidence/allegation-7',
    });
    const scopeOf = (id: string): ActorOrganizationScope => ({
      tenantWide: false,
      organizationIds: [id],
    });

    const first = (await svc.submit(TENANT, dto, E1_USER)) as Row;
    const again = (await svc.submit(TENANT, dto, E1_USER)) as Row;

    // One case per intake intent: the retry returns the same case.
    expect(again.id).toBe(first.id);
    expect(s.tables.employment_complaints).toHaveLength(1);
    expect(first).toMatchObject({
      complainant_staff_id: 'staff-e1',
      organization_id: SCHOOL_A,
      status: 'RECEIVED',
    });

    // Submission wrote the case and one value-free audit fact, nothing else.
    expect(s.touched).toEqual([
      'employment_complaints.create',
      'audit_logs.create',
    ]);
    expect(JSON.stringify(s.tables.audit_logs)).not.toContain(
      'evidence/allegation-7',
    );

    // Another person reusing the intent cannot attach to or fork the case.
    await expect(svc.submit(TENANT, dto, E2_USER)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(s.tables.employment_complaints).toHaveLength(1);

    // An ordinary supervisor in school A sees the minimum only; school B none.
    const inScope = await svc.listForSupervisor(
      TENANT,
      scopeOf(SCHOOL_A),
      new ListEmploymentComplaintsQueryDto(),
    );
    expect(inScope.items).toEqual([
      { id: first.id, received_on: '2026-12-11', status: 'RECEIVED' },
    ]);
    const outOfScope = await svc.listForSupervisor(
      TENANT,
      scopeOf(SCHOOL_B),
      new ListEmploymentComplaintsQueryDto(),
    );
    expect(outOfScope.items).toEqual([]);
  });
});
