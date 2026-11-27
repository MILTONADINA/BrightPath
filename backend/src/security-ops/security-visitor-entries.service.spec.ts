import type { PrismaService } from '../prisma/prisma.service';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import {
  actorOf,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const OFFICER = '33333333-3333-4333-8333-333333333333';
const ENTRY = '44444444-4444-4444-8444-444444444444';
const ENTRY_2 = '55555555-5555-4555-8555-555555555555';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function setup(requiredFields: string[] = []) {
  const db = new SecurityOpsFakeDb();
  db.seed('security_entry_procedures', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    version: 1,
    required_fields: requiredFields,
    retention_class: 'visitor_entry_lb08',
    day_boundary_minutes: 0,
  });
  const service = new SecurityVisitorEntriesService(
    db as unknown as PrismaService,
  );
  return { db, service, actor: actorOf(OFFICER) };
}

const day1 = new Date('2026-05-01T09:00:00Z');
const day2 = new Date('2026-05-02T09:00:00Z');

describe('SecurityVisitorEntriesService (FR-013, FR-014, FR-015, US-33.1)', () => {
  it('BPA-SECURITY-OPERATIONS D3 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history', async () => {
    const { db, service, actor } = setup();
    const created = await service.register(
      actor,
      { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
      day1,
    );
    expect(created).toMatchObject({
      staff_performed_procedure: true,
      cleared: false,
      state: 'on_site',
    });
    expect(db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_visitor_entries',
      'security_visitor_entry_events',
    ]);

    await service.correct(
      actor,
      ENTRY,
      { intent_id: uuid(1), reason: 'typo', visitor_name: 'Ama K.' },
      day1,
    );
    const exited = await service.exit(
      actor,
      ENTRY,
      { intent_id: uuid(2) },
      day1,
    );
    expect(exited).toMatchObject({
      visitor_name: 'Ama K.',
      state: 'departed',
      corrections: 1,
    });
    expect(db.rows('security_visitor_entries')[0].visitor_name).toBe('Ama');

    await service.register(
      actor,
      { id: ENTRY_2, visitor_name: 'Kofi', purpose: 'Delivery' },
      day1,
    );
    const page = await service.list(actor, {}, day2);
    const expired = page.data.find((e) => e.id === ENTRY_2);
    expect(expired?.state).toBe('expired_not_confirmed_departed');
    const events = db
      .rows('security_visitor_entry_events')
      .map((e) => e.event_type);
    expect(events).toEqual([
      'registered',
      'corrected',
      'exited',
      'registered',
      'expired',
    ]);
    for (const e of db.rows('security_visitor_entry_events')) {
      expect(
        Object.keys(e.changes as object).every((k) =>
          [
            'procedure_version',
            'visitor_name',
            'purpose',
            'host_name',
          ].includes(k),
        ),
      ).toBe(true);
    }
  });

  it('FR-013: refuses identity fields the procedure does not name', async () => {
    const { db, service, actor } = setup();
    await expect(
      service.register(
        actor,
        {
          id: ENTRY,
          visitor_name: 'Ama',
          purpose: 'Meeting',
          phone: '0700000000',
        },
        day1,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.VISITOR.FIELD_NOT_PERMITTED' });
    expect(db.rows('security_visitor_entries')).toHaveLength(0);
  });

  it('FR-013: requires a procedure-named identity document and reports the missing field', async () => {
    const { service, actor } = setup(['id_document_number']);
    await expect(
      service.register(
        actor,
        { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
        day1,
      ),
    ).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.IDENTITY_REQUIRED',
      details: { fields: ['id_document_number'] },
    });
  });

  it('FR-013: collects nothing when the school has no procedure with a retention class', async () => {
    const db = new SecurityOpsFakeDb();
    const service = new SecurityVisitorEntriesService(
      db as unknown as PrismaService,
    );
    await expect(
      service.register(
        actorOf(OFFICER),
        { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
        day1,
      ),
    ).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.PROCEDURE_UNCONFIGURED',
    });
  });

  it('FR-015: predicates tenant and leaf school on every query; another school sees nothing', async () => {
    const { db, service, actor } = setup();
    await service.register(
      actor,
      { id: ENTRY, visitor_name: 'Ama', purpose: 'Meeting' },
      day1,
    );
    const other = actorOf(OFFICER, SCHOOL_B);
    const page = await service.list(other, {}, day1);
    expect(page.data).toEqual([]);
    await expect(
      service.exit(other, ENTRY, { intent_id: uuid(3) }, day1),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    for (const call of db.calls.filter((c) =>
      c.table.startsWith('security_visitor'),
    )) {
      const where = (call.args.where ?? (call.args.data as object)) as Record<
        string,
        unknown
      >;
      expect(where.tenant_id).toBe(TENANT);
      expect(where.organization_id).toBeDefined();
    }
  });
});
