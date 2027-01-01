import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import {
  employmentWorld,
  shapeEncryption,
} from './employment-relationships-shape.spec-helper';
import { ACTOR, ORG, TENANT, rowId } from './staff-memory-prisma.spec-helper';
// The live grant and own-record reads are proved at the routes
// (employment-ruled-acts.spec.ts); this file is about the exit's own rules.
jest.mock('./employment-write-fence.helper', () => ({
  ...jest.requireActual('./employment-write-fence.helper'),
  fenceEmploymentWrite: jest.fn().mockResolvedValue(undefined),
  isOwnStaffRecord: jest.fn().mockResolvedValue(false),
  ownCaseRefused: jest.fn(),
}));

// Pinned instant handed to every exit call; the effective date is derived from it.
const NOW = new Date('2026-12-01T00:00:00.000Z');
const VERIFIER = '99999999-9999-4999-8999-999999999999';

/** INV-CONTRACT-023: exits and linkages return stored rows; a partition read its rows. */
/** CAP-EXIT: not the author of the employment. */
const ENDER = '30000000-0000-4000-8000-0000000000ee';

describe('INV-CONTRACT-023 employment boundary responses match their published DTOs', () => {
  it('scheduleExit and cancelExit: each write and its replay', async () => {
    const { db, create, newIntent } = employmentWorld();
    const { employment } = await create(newIntent());
    const exits = new EmploymentRelationshipsExitService(db.client());
    const id = employment.id as string;
    const schedule = {
      intent_id: rowId(),
      effective_at: new Date(NOW.getTime() + 61 * 86_400_000).toISOString(),
      reason: 'Resigned',
    };
    const scheduled = await exits.schedule(
      TENANT,
      SCOPE,
      id,
      schedule,
      ENDER,
      NOW,
    );
    const scheduleReplay = await exits.schedule(
      TENANT,
      SCOPE,
      id,
      schedule,
      ENDER,
      NOW,
    );
    for (const body of [scheduled, scheduleReplay]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsBoundaryController,
          'scheduleExit',
          body,
        ),
      ).toEqual([]);
    }
    const cancel = { intent_id: rowId(), reason: 'Withdrawn' };
    const cancelled = await exits.cancel(TENANT, SCOPE, id, cancel, ACTOR, NOW);
    const cancelReplay = await exits.cancel(
      TENANT,
      SCOPE,
      id,
      cancel,
      ACTOR,
      NOW,
    );
    expect(cancelReplay.cancel_intent_id).toBe(cancel.intent_id);
    for (const body of [cancelled, cancelReplay]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsBoundaryController,
          'cancelExit',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('recordLinkage: a link and its replay', async () => {
    const { db, staff } = employmentWorld();
    db.seed('public_users', { id: VERIFIER, tenant_id: TENANT });
    const account = db.seed('public_users', { tenant_id: TENANT });
    const linkages = new EmploymentRelationshipsLinkageService(db.client());
    const dto = {
      intent_id: rowId(),
      kind: 'person_account' as const,
      scope_kind: 'LEAF' as const,
      organization_id: ORG,
      left_ref: staff.id as string,
      right_ref: account.id as string,
      proof_ref: 'proof-1',
      verified_by: VERIFIER,
    };
    const first = await linkages.record(TENANT, SCOPE, dto, ACTOR);
    const replay = await linkages.record(TENANT, SCOPE, dto, ACTOR);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsBoundaryController,
          'recordLinkage',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('readPartition: decrypted rows and an empty partition', async () => {
    const { db, staff, create, newIntent } = employmentWorld();
    const { employment } = await create(newIntent());
    const encryption = shapeEncryption();
    db.seed('hr_partition_contact', {
      tenant_id: TENANT,
      organization_id: ORG,
      employment_id: employment.id,
      classification: 'contact',
      payload_ciphertext: encryption.encrypt(
        JSON.stringify({ phone: '+254700000000' }),
      ),
    });
    const reads = new EmploymentRelationshipsReadService(
      db.client(),
      encryption,
    );
    const read = (partition: 'contact' | 'health') =>
      reads.readPartition(
        TENANT,
        SCOPE,
        staff.id as string,
        partition,
        'payroll-audit',
        ACTOR,
      );
    const rows = await read('contact');
    const empty = await read('health');
    expect(rows.data).toHaveLength(1);
    expect(empty.data).toEqual([]);
    for (const body of [rows, empty]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsBoundaryController,
          'readPartition',
          body,
        ),
      ).toEqual([]);
    }
  });
});
