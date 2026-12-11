/**
 * FR-012 (BP-FILE-SCAN-001) behaviour spec.
 * Gherkin: US-15.4 BP-FILE-SCAN-AC-001, 0063-R02-AC-001, 0401-R01-AC-001,
 * 0480-R04-AC-001: only one authorized conclusive CLEAN under the current
 * approved policy makes an object USABLE; outages never do.
 */
import { DECORATORS } from '@nestjs/swagger';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ServiceRoleBearerGuard } from '../../common/guards/service-role-bearer.guard';
import { decideFileScan } from './file-scan-decision.helper';
import { FileScanResultService } from './file-scan-result.service';
import { FileScanResultController } from './file-scan-result.controller';
import { NoLiveFileScannerAdapter } from './file-scanner.adapter';
import {
  FILE_CONTENT_POLICY_APPROVED,
  FILE_CONTENT_POLICY_VERSION,
} from './file-lifecycle-policy';
import {
  FakeLifecycleDb,
  SCHOOL_A,
  STAFF,
  TENANT,
} from './file-lifecycle-fakes.spec-helper';

jest.mock('./file-lifecycle-policy', () => ({
  ...jest.requireActual('./file-lifecycle-policy'),
  FILE_OPERATIONS_ENABLED: true,
}));

const POLICY = FILE_CONTENT_POLICY_VERSION;
const OBJECT_ID = '99999999-9999-4999-8999-999999999999';

describe('feature 15 BP-FILE-SCAN-001 FR-012 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): decision table', () => {
  const decide = (
    state: string,
    outcome: any,
    extra: Partial<Parameters<typeof decideFileScan>[0]> = {},
  ) =>
    decideFileScan({
      state,
      outcome,
      policyVersion: POLICY,
      priorOutcomes: [],
      policyApproved: true,
      ...extra,
    });

  it.each(['MALICIOUS', 'UNSUPPORTED'])(
    '%s rejects a quarantined object',
    (outcome) => {
      expect(decide('QUARANTINED', outcome)).toEqual({
        kind: 'transition',
        to: 'REJECTED',
      });
    },
  );

  it.each(['TIMEOUT', 'OUTAGE', 'ERROR'])(
    '%s keeps the object quarantined',
    (outcome) => {
      expect(decide('QUARANTINED', outcome)).toEqual({
        kind: 'hold',
        reason: 'INCONCLUSIVE',
      });
    },
  );

  it('a stale policy version never concludes', () => {
    expect(
      decide('QUARANTINED', 'CLEAN', { policyVersion: 'old-policy' }),
    ).toEqual({
      kind: 'hold',
      reason: 'STALE_POLICY',
    });
  });

  it('CLEAN after a rejecting result is conflicting evidence, not usable', () => {
    expect(
      decide('QUARANTINED', 'CLEAN', { priorOutcomes: ['MALICIOUS'] }),
    ).toEqual({
      kind: 'hold',
      reason: 'CONFLICTING_EVIDENCE',
    });
  });

  it('a duplicate CLEAN does not conclude twice', () => {
    expect(
      decide('QUARANTINED', 'CLEAN', { priorOutcomes: ['CLEAN'] }),
    ).toEqual({
      kind: 'hold',
      reason: 'DUPLICATE_RESULT',
    });
  });

  it('one conclusive CLEAN under the approved policy moves QUARANTINED -> USABLE', () => {
    expect(decide('QUARANTINED', 'CLEAN')).toEqual({
      kind: 'transition',
      to: 'USABLE',
    });
  });

  it.each(['RESERVED', 'REJECTED', 'USABLE', 'EXPIRED', 'PURGED'])(
    'no scan result moves a %s object (no RESERVED -> USABLE shortcut)',
    (state) => {
      expect(decide(state, 'CLEAN')).toEqual({
        kind: 'hold',
        reason: 'NOT_QUARANTINED',
      });
      expect(decide(state, 'MALICIOUS')).toEqual({
        kind: 'hold',
        reason: 'NOT_QUARANTINED',
      });
    },
  );

  it('the shipped policy is unapproved, so CLEAN cannot make anything usable today', () => {
    expect(FILE_CONTENT_POLICY_APPROVED).toBe(false);
    expect(
      decideFileScan({
        state: 'QUARANTINED',
        outcome: 'CLEAN',
        policyVersion: POLICY,
        priorOutcomes: [],
      }),
    ).toEqual({ kind: 'hold', reason: 'POLICY_UNAPPROVED' });
  });

  it('the only scanner adapter has no live provider and reports an outage', async () => {
    await expect(new NoLiveFileScannerAdapter().submit()).resolves.toEqual({
      accepted: false,
      outcome: 'OUTAGE',
    });
  });
});

describe('feature 15 BP-FILE-SCAN-001 FR-012 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): scan-result reconciliation', () => {
  let db: FakeLifecycleDb;
  let service: FileScanResultService;

  beforeEach(() => {
    db = new FakeLifecycleDb();
    db.objects.push({
      id: OBJECT_ID,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      state: 'QUARANTINED',
      server_path: `${TENANT}/${SCHOOL_A}/document/${OBJECT_ID}`,
      purpose: 'document',
      bytes: BigInt(10),
      checksum: 'e'.repeat(64),
      content_type: 'application/pdf',
      policy_version: null,
      legal_hold: false,
      created_by: STAFF,
    });
    service = new FileScanResultService(db.client);
  });

  const record = (
    outcome: any,
    evidence_ref: string,
    policy_version = POLICY,
  ) => service.record(OBJECT_ID, { outcome, evidence_ref, policy_version });

  it('an outage keeps the object quarantined and records the evidence', async () => {
    await expect(record('OUTAGE', 'scan:1')).resolves.toMatchObject({
      state: 'QUARANTINED',
      transitioned: false,
      reason: 'INCONCLUSIVE',
    });
    expect(db.evidence).toHaveLength(1);
  });

  it('malicious content is rejected under the current policy', async () => {
    await expect(record('MALICIOUS', 'scan:2')).resolves.toMatchObject({
      state: 'REJECTED',
      transitioned: true,
    });
    expect(db.objects[0].policy_version).toBe(POLICY);
  });

  it('a replayed evidence_ref is a duplicate; a changed one is conflicting', async () => {
    await record('TIMEOUT', 'scan:3');
    await expect(record('TIMEOUT', 'scan:3')).resolves.toMatchObject({
      reason: 'DUPLICATE_RESULT',
    });
    await expect(record('MALICIOUS', 'scan:3')).resolves.toMatchObject({
      reason: 'CONFLICTING_EVIDENCE',
      state: 'QUARANTINED',
    });
    expect(db.evidence).toHaveLength(1);
  });

  it('CLEAN under the unapproved shipped policy never makes the object usable', async () => {
    await expect(record('CLEAN', 'scan:4')).resolves.toMatchObject({
      state: 'QUARANTINED',
      transitioned: false,
      reason: 'POLICY_UNAPPROVED',
    });
  });

  it('the route is service-role only and excluded from client SDKs', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      FileScanResultController,
    );
    expect(guards).toEqual([ServiceRoleBearerGuard]);
    expect(
      Reflect.getMetadata(
        DECORATORS.API_EXCLUDE_CONTROLLER,
        FileScanResultController,
      ),
    ).toEqual([true]);
  });
});
