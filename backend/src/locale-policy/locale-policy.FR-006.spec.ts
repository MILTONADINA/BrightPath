// INV-VERIFY-024-CLASS: Enumerates every locale-policy production file and asserts none defines an offline pack, sync table or offline operation.
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import type { Prisma } from '@prisma/client';
import { LEGACY_GENERIC_SYNC_OPERATION_IDS } from '../common/graph-typed-offline-policy-helper';
import { runWithLocalePolicyIntent } from './locale-policy-intent.helper';
import {
  ACTOR,
  mockPrisma,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';
import {
  LOCALE_POLICY_OPERATIONS,
  localePolicyOperation,
  operationAdmitted,
  type LocalePolicyOperationId,
} from './locale-policy-operations.catalogue';

/**
 * FR-006 (BP-GLOBAL-AC-005): online-only until a release profile names an
 * offline-capable portion; nothing is queued or replayed server-side and a lost
 * response retries online under the same intent.
 */
describe('FR-006 online-only feature', () => {
  it('[BP-GLOBAL-AC-005 FR-006] no locale-policy operation declares an offline envelope or is admitted', () => {
    expect(LOCALE_POLICY_OPERATIONS.length).toBeGreaterThan(0);
    const allowedKeys = ['id', 'requirement', 'capability', 'idempotency'];
    for (const op of LOCALE_POLICY_OPERATIONS) {
      const keys = Object.keys(op);
      expect(keys.filter((k) => !allowedKeys.includes(k))).toEqual([]);
      expect(keys.some((k) => /offline|envelope|sync/i.test(k))).toBe(false);
      // CTO ruling 2026-12-18: no row carries a static admission flag.
      expect(Object.hasOwn(op, 'admitted')).toBe(false);
    }
    const catalogueSource = readFileSync(
      join(__dirname, 'locale-policy-operations.catalogue.ts'),
      'utf8',
    );
    expect(catalogueSource).not.toMatch(
      /offline_operations|offline_envelope|offlineAvailable/,
    );
  });

  it('[BP-GLOBAL-AC-005 FR-006] no locale-policy operation is a legacy generic sync or offline-pack route', () => {
    const syncIds = Object.values(LEGACY_GENERIC_SYNC_OPERATION_IDS);
    expect(Array.from(LOCALE_POLICY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of LOCALE_POLICY_OPERATIONS) {
      expect(syncIds).not.toContain(op.id);
    }
    const dir = __dirname;
    const sources = readdirSync(dir).filter(
      (f) => f.endsWith('.ts') && !f.includes('.spec'),
    );
    for (const file of sources) {
      expect(readFileSync(join(dir, file), 'utf8')).not.toMatch(
        /offline_pack|OfflinePack|syncTable|offline_operations/,
      );
    }
  });

  it('[BP-GLOBAL-AC-005 FR-006] while the global-acceptance cells are PENDING the cell term admits no operation, and the lookup resolves no offline operation id', () => {
    // operationAdmitted() is the cells-only term since the 2026-12-18 ruling;
    // false here proves the PENDING cells, not a code lock.
    for (const op of LOCALE_POLICY_OPERATIONS) {
      expect({ id: op.id, admitted: operationAdmitted(op.id) }).toEqual({
        id: op.id,
        admitted: false,
      });
      expect(Object.keys(localePolicyOperation(op.id)).sort()).toEqual(
        ['capability', 'id', 'idempotency', 'requirement'].sort(),
      );
    }
    for (const id of ['offline_operations', 'locale_policy.offline_sync']) {
      expect(() =>
        localePolicyOperation(id as LocalePolicyOperationId),
      ).toThrow('Unknown locale-policy operation');
    }
  });

  it('[BP-GLOBAL-AC-005 FR-006] a lost response retries online under the same intent and replays the first effect', async () => {
    const db = mockPrisma();
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      actorId: ACTOR,
      operation: 'LOCALE_SUBJECT_CREATE' as const,
      intentId: 'intent-subject-01',
      digest: 'd1',
    };
    const effect = jest.fn().mockResolvedValue({ id: 'first' });
    const tx = db as unknown as Prisma.TransactionClient;
    await runWithLocalePolicyIntent(tx, scope, effect);
    db.locale_policy_effect_intents.findUnique.mockResolvedValue({
      effect_digest: 'd1',
      actor_id: ACTOR,
      response: { id: 'first' },
    });
    const retry = jest.fn().mockResolvedValue({ id: 'second' });
    await expect(runWithLocalePolicyIntent(tx, scope, retry)).resolves.toEqual({
      id: 'first',
    });
    expect(retry).not.toHaveBeenCalled();
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
