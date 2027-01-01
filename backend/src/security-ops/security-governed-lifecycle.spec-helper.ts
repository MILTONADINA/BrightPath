import type { Prisma } from '@prisma/client';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import {
  SecurityOpsFakeDb,
  actorOf,
  seedProfile,
} from './security-ops-fake-db.spec-helper';
import type {
  SecurityLifecycleAuthoritySource,
  SecurityLifecycleOperation,
} from './security-governed-lifecycle.helper';
import type { SecurityActor } from './security-operations.helper';
import { SecurityGovernedConfigurationService } from './security-governed-configuration.service';
import { FacilitySafetyDecisionService } from './facility-safety-decision.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';

export const NOW = new Date('2026-12-22T09:00:00Z');
export const ACTOR = actorOf('10000000-0000-4000-8000-000000000001');
export const APPOINTER = '10000000-0000-4000-8000-000000000002';
export const TYPE_ID = '20000000-0000-4000-8000-000000000001';
export const ORDER_ID = '30000000-0000-4000-8000-000000000001';
export const DECISION_ID = '40000000-0000-4000-8000-000000000001';
export const NEXT_ID = '50000000-0000-4000-8000-000000000001';
export const publication = {
  id: TYPE_ID,
  expectedVersion: 0,
  typeCode: 'repair',
  requiredEvidenceKinds: ['photo'],
};
export const decision = {
  id: DECISION_ID,
  workOrderId: ORDER_ID,
  decision: 'site_safe' as const,
  supersedesId: null,
};

/** Unit double only: serial transactions and rollback, never persistence proof. */
export class LifecycleDb extends SecurityOpsFakeDb {
  private tail = Promise.resolve();
  readonly $executeRaw = jest.fn().mockResolvedValue(1);
  $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    const result = this.tail.then(async () => {
      const before = structuredClone(this.tables);
      try {
        return await fn(this);
      } catch (error) {
        for (const name of Object.keys(this.tables)) delete this.tables[name];
        Object.assign(this.tables, before);
        throw error;
      }
    });
    this.tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}

export function lifecycleFixture() {
  const db = new LifecycleDb();
  seedProfile(db, ACTOR.userId);
  // The rounds a spec of this fixture issues on, each recording its school.
  for (const id of [TYPE_ID, '80000000-0000-4000-8000-000000000001'])
    db.seed('security_rounds', {
      id,
      tenant_id: ACTOR.tenantId,
      organization_id: ACTOR.schoolId,
    });
  let override: Partial<
    NonNullable<
      Awaited<ReturnType<SecurityLifecycleAuthoritySource['resolve']>>
    >
  > = {};
  let missing = false;
  const authority: SecurityLifecycleAuthoritySource = {
    resolve: jest.fn(
      (
        _tx: Prisma.TransactionClient,
        actor: SecurityActor,
        operation: SecurityLifecycleOperation,
      ) =>
        Promise.resolve(
          missing
            ? null
            : {
                tenantId: actor.tenantId,
                schoolId: actor.schoolId,
                principalId: actor.userId,
                operation,
                appointedBy: APPOINTER,
                authorityReference: 'school-appointment-1',
                effectiveFrom: new Date('2026-12-01T00:00:00Z'),
                effectiveTo: new Date('2099-01-01T00:00:00Z'),
                ...override,
              },
        ),
    ),
  };
  const configuration = new SecurityGovernedConfigurationService(
    asPrisma(db),
    authority,
  );
  const safety = new FacilitySafetyDecisionService(asPrisma(db), authority);
  const orders = new FacilityWorkOrdersService(asPrisma(db));
  // Raised by another person: nobody certifies work they reported (FR-024).
  const createOrder = () =>
    orders.create(
      { ...ACTOR, userId: APPOINTER },
      {
        id: ORDER_ID,
        type_code: 'repair',
        title: 'Repair',
        location_label: 'Block A',
      },
      NOW,
    );
  return {
    db,
    authority,
    configuration,
    safety,
    orders,
    createOrder,
    overrideGrant: (value: typeof override) => {
      override = value;
    },
    revokeGrant: () => {
      missing = true;
    },
  };
}
