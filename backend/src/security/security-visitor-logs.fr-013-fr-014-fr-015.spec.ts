import type { PrismaService } from '../prisma/prisma.service';
import {
  LEGACY_VISITOR_LIST_MAX,
  legacyVisitorSelect,
  legacyVisitorWriteRetired,
  listLegacyVisitorLogs,
  projectLegacyVisitorLog,
} from './security-visitor-logs.helper';
import {
  actorOf,
  OTHER_TENANT,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  TENANT,
} from '../security-ops/security-ops-fake-db.spec-helper';

/**
 * Feature 33 legacy visitor-log minimisation (FR-007, FR-013, FR-014, FR-015).
 * Behaviour tests for the read projection, the school scope and the retired
 * writer, over the shared in-memory Prisma stand-in.
 */
const OFFICER = '33333333-3333-4333-8333-333333333333';
const at = new Date('2026-05-01T09:00:00Z');

function legacyRow(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    visitor_name: 'Ama',
    purpose: 'Meeting',
    visiting: 'Bursar',
    check_in_time: at,
    check_out_time: null,
    status: 'checked_in',
    created_at: at,
    visitor_phone: '0700000000',
    visitor_email: 'ama@example.test',
    visitor_id_type: 'national_id',
    visitor_id_number: 'ID-123',
    vehicle_registration: 'KAA 001',
    notes: 'free text',
    ...extra,
  };
}

function setup(requiredFields: string[] | null = []) {
  const db = new SecurityOpsFakeDb();
  if (requiredFields) {
    db.seed('security_entry_procedures', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version: 1,
      required_fields: requiredFields,
      retention_class: 'visitor_entry_lb08',
      day_boundary_minutes: 0,
    });
  }
  return { db, prisma: db as unknown as PrismaService };
}

describe('legacy visitor log minimisation (feature 33)', () => {
  it('FR-013: collects and returns name and purpose only by default', async () => {
    const { db, prisma } = setup([]);
    db.seed('visitor_logs', legacyRow('v-1'));
    const [view] = await listLegacyVisitorLogs(prisma, actorOf(OFFICER));
    expect(view).toEqual({
      id: 'v-1',
      visitor_name: 'Ama',
      purpose: 'Meeting',
      visiting: 'Bursar',
      check_in_time: at,
      check_out_time: null,
      status: 'checked_in',
      created_at: at,
      cleared: false,
    });
    const select = db.calls.find((c) => c.table === 'visitor_logs')?.args
      .select as Record<string, unknown>;
    for (const column of [
      'visitor_phone',
      'visitor_email',
      'visitor_id_type',
      'visitor_id_number',
      'vehicle_registration',
      'notes',
    ]) {
      expect(select).not.toHaveProperty(column);
    }
  });

  it('FR-013: an unconfigured procedure still returns no identity field', async () => {
    const { db, prisma } = setup(null);
    db.seed('visitor_logs', legacyRow('v-1'));
    const [view] = await listLegacyVisitorLogs(prisma, actorOf(OFFICER));
    expect(view).not.toHaveProperty('visitor_phone');
    expect(view).not.toHaveProperty('id_number');
    expect(view).not.toHaveProperty('visitor_email');
  });

  it('FR-013: returns exactly the identity fields the school procedure names', () => {
    const procedure = {
      version: 1,
      requiredFields: ['id_document_number', 'email'] as const,
      retentionClass: 'c',
      dayBoundaryMinutes: 0,
    };
    expect(legacyVisitorSelect(procedure)).toMatchObject({
      visitor_id_type: true,
      visitor_id_number: true,
      visitor_email: true,
    });
    expect(legacyVisitorSelect(procedure)).not.toHaveProperty('visitor_phone');
    const view = projectLegacyVisitorLog(legacyRow('v-1'), procedure);
    expect(view).toMatchObject({
      id_type: 'national_id',
      id_number: 'ID-123',
      visitor_email: 'ama@example.test',
    });
    expect(view).not.toHaveProperty('visitor_phone');
  });

  it('FR-007 FR-015: predicates tenant AND leaf school; NULL-school legacy rows are never a wildcard', async () => {
    const { db, prisma } = setup([]);
    db.seed('visitor_logs', legacyRow('mine'));
    db.seed(
      'visitor_logs',
      legacyRow('other-school', { organization_id: SCHOOL_B }),
    );
    db.seed(
      'visitor_logs',
      legacyRow('other-tenant', { tenant_id: OTHER_TENANT }),
    );
    db.seed(
      'visitor_logs',
      legacyRow('unattributed', { organization_id: null }),
    );
    const rows = await listLegacyVisitorLogs(prisma, actorOf(OFFICER));
    expect(rows.map((r) => r.id)).toEqual(['mine']);
    for (const call of db.calls) {
      const where = call.args.where as Record<string, unknown>;
      expect(where.tenant_id).toBe(TENANT);
      expect(where.organization_id).toBe(SCHOOL_A);
    }
  });

  it('bounds every legacy list at 100 rows and filters current visitors', async () => {
    const { db, prisma } = setup([]);
    db.seed('visitor_logs', legacyRow('in'));
    db.seed(
      'visitor_logs',
      legacyRow('out', { status: 'checked_out', check_out_time: at }),
    );
    const current = await listLegacyVisitorLogs(prisma, actorOf(OFFICER), {
      currentOnly: true,
      limit: 5000,
    });
    expect(current.map((r) => r.id)).toEqual(['in']);
    const call = db.calls.filter((c) => c.table === 'visitor_logs').pop();
    expect(call?.args.take).toBe(LEGACY_VISITOR_LIST_MAX);
  });

  it('FR-014: reading a legacy log grants nothing and states no clearance', async () => {
    const { db, prisma } = setup([]);
    db.seed('visitor_logs', legacyRow('v-1'));
    const [view] = await listLegacyVisitorLogs(prisma, actorOf(OFFICER));
    expect(view.cleared).toBe(false);
    expect(db.writtenTables()).toEqual([]);
  });

  it('FR-015: the legacy writer is retired with a stable domain code', () => {
    const error = legacyVisitorWriteRetired();
    expect(error.code).toBe('SECURITY.VISITOR.LEGACY_WRITE_RETIRED');
    expect(error.getStatus()).toBe(410);
  });
});
