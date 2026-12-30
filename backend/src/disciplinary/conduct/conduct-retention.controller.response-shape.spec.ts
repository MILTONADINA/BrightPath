import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ConductAggregateService } from './conduct-aggregate.service';
import { ConductLegalHoldService } from './conduct-legal-hold.service';
import { ConductPolicyVersionService } from './conduct-policy-version.service';
import { ConductRetentionController } from './conduct-retention.controller';
import {
  ACTOR,
  conductWorld,
  INCIDENT,
  SCHOOL,
  seedConductPolicy,
  shapeUuid as uuid,
  STUDENT,
  TENANT,
} from './conduct-shape-db.spec-helper';

/** INV-CONTRACT-023: hold and aggregate routes publish what their services return. */
const ITEM = uuid(1);
const route = (handler: string, body: unknown) =>
  routeResponseMismatches(ConductRetentionController, handler, body);

describe('INV-CONTRACT-023 retention responses match their published DTOs', () => {
  it('legal hold and replay; aggregate with a suppressed and a shown cell', async () => {
    const db = conductWorld();
    db.seed('organizations', { id: SCHOOL, tenant_id: TENANT });
    db.seed('conduct_evidence_items', {
      id: ITEM,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: STUDENT,
      behavior_incident_id: INCIDENT,
    });
    seedConductPolicy(db);
    for (const status of [
      'allegation',
      'allegation',
      'allegation',
      'finding',
    ]) {
      db.seed('conduct_allegations', {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        learner_status: status,
      });
    }
    const prisma = db.client();
    const holds = new ConductLegalHoldService(prisma);
    const dto = { intent_id: uuid(2), reason: 'Litigation pending' };
    const placed = await holds.place(TENANT, ACTOR, ITEM, dto);
    const replay = await holds.place(TENANT, ACTOR, ITEM, dto);
    const aggregates = new ConductAggregateService(
      prisma,
      new ConductPolicyVersionService(prisma),
    );
    const cells = await aggregates.learnerStatusCells(TENANT, ACTOR, SCHOOL);
    expect(replay.replayed).toBe(true);
    expect(cells.cells.map((c) => c.count)).toContain(null);
    expect([
      route('placeHold', placed),
      route('placeHold', replay),
      route('learnerStatus', cells),
    ]).toEqual([[], [], []]);
  });

  it('executeRun publishes no 2xx: its only answer in this build is the typed 503 refusal', () => {
    const db = conductWorld();
    const prisma = db.client();
    const controller = new ConductRetentionController(
      new ConductLegalHoldService(prisma),
      new ConductAggregateService(
        prisma,
        new ConductPolicyVersionService(prisma),
      ),
    );
    let refusal: unknown;
    try {
      controller.executeRun(
        {} as never,
        {
          user: { tenant_id: TENANT, sub: ACTOR },
        } as never,
      );
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE,
    );
    expect((refusal as DomainException).getStatus()).toBe(503);
    const statuses = Object.keys(
      (Reflect.getMetadata(
        'swagger/apiResponse',
        ConductRetentionController.prototype.executeRun,
      ) ?? {}) as Record<string, unknown>,
    );
    expect(statuses.filter((status) => /^2\d\d$/.test(status))).toEqual([]);
    expect(statuses).toContain('503');
  });
});
