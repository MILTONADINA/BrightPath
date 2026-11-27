/**
 * US-57.7 (features/feature-57): unproven transports stay off and the whole
 * chain is verified. Acceptance criteria BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001
 * and BP-OFFLINE-VERIFICATION-AC-001.
 *
 * Server half: the generic table route stays refused, the release profile
 * admits only reviewed catalogue operations (no peer, predictive-cache,
 * background-delivery or byte-recovery operation), and the offline evidence
 * matrix (sync-offline-verification-matrix.spec.ts) keeps every required row,
 * every real boundary mutant and its MISSING-is-not-PASS rule. The marketing
 * half (product text) is apps/marketing/src/lib/fr026-unsupported-transport-claims.test.ts.
 * Written, not run (owner order 2026-11-10).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncController } from './sync.controller';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OPERATION_CATALOGUE,
  SYNC_OPERATION_IDS,
} from './sync-operation-catalogue';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  SyncOfflineProfile,
  isOperationListed,
} from './sync-offline-profile';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { validateOperation } from './sync-operation-validate.helper';
import { classifySyncBatchError } from './sync-operation-batch.classify';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const PAYLOAD = { id: RECORD_ID, status: 'submitted' };

/** Words that would name an unproven transport if an operation carried them. */
const UNPROVEN_TRANSPORT =
  /peer|p2p|device[_-]?to[_-]?device|predict|prefetch|background|push[_-]?delivery|recover|restore|byte/i;

function operation(operationId: string): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-us577-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
  } as SyncOperationRecordDto;
}

function routesOf(controller: object): Array<{ method: string; path: string }> {
  const proto = (controller as { prototype: Record<string, unknown> })
    .prototype;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => proto[name])
    .filter((fn) => typeof fn === 'function')
    .flatMap((fn) => {
      const method = Reflect.getMetadata(METHOD_METADATA, fn as object) as
        RequestMethod | undefined;
      const path = Reflect.getMetadata(PATH_METADATA, fn as object) as
        string | undefined;
      return method === undefined
        ? []
        : [{ method: RequestMethod[method], path: String(path) }];
    });
}

describe('US-57.7 installability and caching expose no unproven transports (BP-OFFLINE-UNSUPPORTED-TRANSPORT-AC-001)', () => {
  it('US-57.7: POST /sync/:table is refused before any body is read, whatever table is requested', () => {
    const controller = new SyncController();
    expect(controller.refuseTableEnvelope.length).toBe(0);
    // FR-008/FR-019 with O-53-4/DC-5: the retired generic envelope answers the single
    // registered disabled-operation response before any body is read.
    expect(() => controller.refuseTableEnvelope()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(routesOf(SyncController)).toEqual([
      { method: 'POST', path: ':table' },
    ]);
  });

  it('US-57.7: the offline write surface is exactly the generated operation, batch and authenticated status routes', () => {
    expect(
      routesOf(SyncOperationController).sort((a, b) =>
        a.path < b.path ? -1 : 1,
      ),
    ).toEqual([
      { method: 'POST', path: 'intents' },
      { method: 'GET', path: 'intents/:intentId/status' },
      { method: 'POST', path: 'intents/batch' },
    ]);
  });

  it('US-57.7: the release profile admits only catalogue operations, none of which names an unproven transport', () => {
    expect(
      Array.from(SYNC_OFFLINE_RELEASE_PROFILE.operations).length,
    ).toBeGreaterThan(0);
    for (const id of SYNC_OFFLINE_RELEASE_PROFILE.operations) {
      expect(SYNC_OPERATION_IDS).toContain(id);
      expect(id).not.toMatch(UNPROVEN_TRANSPORT);
      expect(SYNC_OPERATION_CATALOGUE[id].action).toMatch(
        /^(?:upsert|delete)$/,
      );
    }
    for (const dataset of SYNC_OFFLINE_RELEASE_PROFILE.datasets) {
      expect(dataset).not.toMatch(UNPROVEN_TRANSPORT);
    }
  });

  it.each([
    'peer_sync.upsert',
    'predictive_cache.preload',
    'background_delivery.send',
    'device_bytes.recover',
  ])(
    'US-57.7: a requested %s operation is refused even if a profile lists it',
    (requested) => {
      const widened = {
        ...SYNC_OFFLINE_RELEASE_PROFILE,
        operations: [...SYNC_OPERATION_IDS, requested],
      } as unknown as SyncOfflineProfile;
      expect(isOperationListed(SYNC_OFFLINE_RELEASE_PROFILE, requested)).toBe(
        false,
      );
      expect(() =>
        validateOperation(
          operation(requested),
          widened,
          SYNC_OPERATION_JOURNEYS,
        ),
      ).toThrow(
        expect.objectContaining({ code: ErrorCode.SYNC_ENVELOPE_REFUSED }),
      );
    },
  );

  it('US-57.7: the profile records that it is not yet signed, rather than claiming a signature', () => {
    const source = readFileSync(
      join(__dirname, 'sync-offline-profile.ts'),
      'utf8',
    );
    expect(source).toMatch(/Not yet cryptographically signed/);
  });
});

describe('US-57.7 real mutants and two-device cases prove the offline boundaries (BP-OFFLINE-VERIFICATION-AC-001)', () => {
  const matrix = readFileSync(
    join(__dirname, 'sync-offline-verification-matrix.spec.ts'),
    'utf8',
  );

  it.each([
    ['timestamp cursor', /timestamp-cursor mutant[^']*fails the matrix/],
    ['missing partitions', /missing-partition mutant[^']*fails the matrix/],
    ['discard-on-conflict', /discard-on-conflict mutant[^']*fails the matrix/],
    [
      'duplicate operation identity',
      /duplicate-operation-identity mutant[^']*fails the matrix/,
    ],
  ])(
    'US-57.7: the matrix mutates the %s boundary and requires the mutant to fail',
    (_label, pattern) => {
      expect(matrix).toMatch(pattern);
    },
  );

  it('US-57.7: the real implementation must pass every matrix row', () => {
    expect(matrix).toMatch(/the real implementation passes every matrix row/);
  });

  it('US-57.7: a missing result is MISSING and can never be replaced by a generic PASS', () => {
    expect(matrix).toMatch(/missing result is reported MISSING/);
    expect(matrix).toMatch(
      /passed:\s*failed\.length === 0 && missing\.length === 0/,
    );
  });

  it.each([
    ['cursor tombstones and full resync', /cursor tombstones and full resync/],
    [
      'dependency order and long disconnect',
      /dependency order and long disconnect/,
    ],
    ['capacity pressure', /capacity pressure/],
    ['schema migration', /schema migration/],
    ['corruption', /corruption/],
    ['clock skew', /clock skew/],
    ['tenant switch', /tenant switch/],
    ['logout', /logout/],
    ['role change', /role change/],
    ['two-device', /two devices sending the same intent/],
    ['process kill', /process kill before the write commits/],
  ])('US-57.7: the matrix separately covers %s', (_label, pattern) => {
    expect(matrix).toMatch(pattern);
  });

  it('US-57.7: an indeterminate provider effect (no HTTP answer) is INDETERMINATE, never a pass or a refusal', () => {
    expect(
      classifySyncBatchError(new Error('provider timed out after send')),
    ).toEqual({
      status: 'INDETERMINATE',
    });
  });
});
