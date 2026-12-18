import { readFileSync } from 'fs';
import { join, resolve } from 'path';
import { Test } from '@nestjs/testing';
import { ActivitiesRecordsService } from './activities-records.service';
import { ACTIVITY_FACTS_PORT } from './activities-facts.port';
import { EFFECT_CARDINALITY_KEY } from './activities-operations';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import {
  DURABLE_MUTATION_KEY,
  DurableMutation,
} from '../common/durable-process/durable-mutation.decorator';
import {
  ACTOR,
  SCOPE,
  WITHDRAW_INTENT,
  grantingFacts,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

type CatalogueOp = {
  id: string;
  method: string;
  owning_module: string;
  effect_cardinality?: string;
};

async function build(prisma: ReturnType<typeof mockPrisma>) {
  const module = await Test.createTestingModule({
    providers: [
      ActivitiesRecordsService,
      { provide: PrismaService, useValue: prisma },
      { provide: ACTIVITY_FACTS_PORT, useValue: grantingFacts() },
    ],
  }).compile();
  return module.get(ActivitiesRecordsService);
}

/**
 * features/feature-03 FR-009 (INV-CONC-002, INV-CONC-008, API-OP-AC-001) over
 * the real controllers' declared cardinality, the committed catalogue and the
 * real withdrawal write. Only Prisma is faked.
 */
describe('feature 03 FR-009 NOT_PROVEN (no activity handler binds the idempotency key to a catalogue_operation_id; see the inner title) row proof', () => {
  it('INV-CONC-002 INV-CONC-008 FR-009 NOT_PROVEN (no activity handler declares the catalogue_operation_id contract: the shared IdempotencyInterceptor binds the key to tenant, method+path, actor/scope and the body digest but the catalogue operation id facet is added only by @DurableMutation, which no activity handler uses, and no activity operation is admitted by the release catalogue or profile, so the required catalogue_operation_id binding is a release-catalogue/profile decision): every mutating activity route declares ZERO_OR_ONE, and the withdrawal intent is bound to the actor, scope and guarded single-winner write', async () => {
    for (const controller of [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
      ActivitiesSessionActionsController,
      ActivitiesSportsWritesController,
    ]) {
      expect(Reflect.getMetadata(EFFECT_CARDINALITY_KEY, controller)).toBe(
        'ZERO_OR_ONE',
      );
    }
    const catalogue = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../operation-catalogue.json'),
        'utf8',
      ),
    ) as { operations: CatalogueOp[] };
    const activity = catalogue.operations.filter(
      (op) => op.owning_module === 'activities',
    );
    const mutating = activity.filter((op) => op.method !== 'GET');
    expect(mutating.length).toBeGreaterThan(0);
    for (const op of mutating) {
      expect({ id: op.id, effect: op.effect_cardinality }).toEqual({
        id: op.id,
        effect: 'ZERO_OR_ONE',
      });
    }

    const prisma = mockPrisma();
    prisma.activity_participation_records.findFirst.mockResolvedValueOnce({
      id: 'participation-1',
      status: 'enrolled',
      withdraw_intent_id: null,
    });
    prisma.activity_participation_records.updateMany.mockResolvedValue({
      count: 1,
    });
    prisma.activity_participation_records.findFirst.mockResolvedValueOnce({
      id: 'participation-1',
      status: 'withdrawn',
      withdraw_intent_id: WITHDRAW_INTENT,
    });
    const service = await build(prisma);

    const row = await service.withdrawParticipation(
      SCOPE,
      ACTOR,
      'participation-1',
      WITHDRAW_INTENT,
    );
    expect(row).toMatchObject({ status: 'withdrawn' });

    // Every read and write is predicated on the tenant and the school leaf.
    const scoped = prisma.activity_participation_records.findFirst.mock
      .calls[0][0] as { where: Record<string, unknown> };
    expect(scoped.where).toEqual({
      id: 'participation-1',
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
    });
    const write = prisma.activity_participation_records.updateMany.mock
      .calls[0][0] as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    // The guarded update IS the single-winner marker: only a still-enrolled row moves.
    expect(write.where).toEqual({
      id: 'participation-1',
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
      status: { not: 'withdrawn' },
    });
    expect(write.data.withdraw_intent_id).toBe(WITHDRAW_INTENT);
    // ...and it names no catalogue operation, which is the unproven binding.
    expect(Object.keys(write.data)).not.toContain('operation_id');
    // No activity write handler declares the @DurableMutation contract, so the
    // idempotency key is never bound to a catalogue_operation_id.
    for (const source of [
      readFileSync(join(__dirname, 'activities-records.controller.ts'), 'utf8'),
      readFileSync(
        join(__dirname, 'activities-event-schedule.controller.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'activities-session-actions.controller.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'activities-sports-writes.controller.ts'),
        'utf8',
      ),
    ]) {
      expect(source).not.toContain('DurableMutation');
    }

    // A second, different intent on the withdrawn row is refused, not replayed.
    prisma.activity_participation_records.findFirst.mockResolvedValueOnce({
      id: 'participation-1',
      status: 'withdrawn',
      withdraw_intent_id: WITHDRAW_INTENT,
    });
    await expect(
      service.withdrawParticipation(
        SCOPE,
        ACTOR,
        'participation-1',
        'intent-withdraw-02',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

/** Every own handler's durable-mutation contract, keyed by method name. */
function durableContracts(target: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const name of Object.getOwnPropertyNames(target)) {
    const value: unknown = Object.getOwnPropertyDescriptor(target, name)?.value;
    if (name === 'constructor' || typeof value !== 'function') continue;
    const contract: unknown = Reflect.getMetadata(DURABLE_MUTATION_KEY, value);
    if (contract !== undefined) out[name] = contract;
  }
  return out;
}

describe('features/feature-03 FR-009 NOT_PROVEN (pins the missing @DurableMutation catalogue_operation_id binding the row requires) behaviour: no activity write handler binds a durable catalogue contract', () => {
  const req = { user: { sub: ACTOR, tenant_id: SCOPE.tenantId } } as never;
  const scope = { resolve: jest.fn().mockResolvedValue(SCOPE) };

  it('the participation and event handlers forward the client intent to the service unchanged', async () => {
    const records = {
      enrolLearner: jest.fn().mockResolvedValue({ id: 'p-1' }),
    };
    const events = {
      scheduleEvent: jest.fn().mockResolvedValue({ id: 'e-1' }),
    };
    const recordsController = new ActivitiesRecordsController(
      scope as never,
      records as never,
    );
    const eventsController = new ActivitiesEventScheduleController(
      scope as never,
      events as never,
    );
    const enrolDto = { learner_id: 'learner-1', intent_id: 'intent-enrol-01' };
    await expect(
      recordsController.enrol('activity-1', enrolDto as never, req),
    ).resolves.toEqual({ id: 'p-1' });
    expect(records.enrolLearner).toHaveBeenCalledWith(
      SCOPE,
      ACTOR,
      'activity-1',
      enrolDto,
    );
    const eventDto = { title: 'Fixture', intent_id: 'intent-event-01' };
    await expect(
      eventsController.schedule('activity-1', eventDto as never, req),
    ).resolves.toEqual({ id: 'e-1' });
    expect(events.scheduleEvent).toHaveBeenCalledWith(
      SCOPE,
      ACTOR,
      'activity-1',
      eventDto,
    );
  });

  it('the session and sports handlers delegate without a durable contract in between', async () => {
    const service = {
      cancelSession: jest.fn().mockResolvedValue({ ok: true }),
    };
    const facade = {
      createSportsTeam: jest.fn().mockResolvedValue({ id: 't-1' }),
    };
    const sessions = new ActivitiesSessionActionsController(service as never);
    const sports = new ActivitiesSportsWritesController(facade as never);
    await expect(
      sessions.cancelSession('session-1', { reason: 'rain' } as never, req),
    ).resolves.toEqual({ ok: true });
    expect(service.cancelSession).toHaveBeenCalledWith(
      'session-1',
      SCOPE.tenantId,
      ACTOR,
      'rain',
    );
    const teamDto = { name: 'U15' };
    await expect(
      sports.createSportsTeam(
        teamDto as never,
        { ...req, organizationScope: { tenantWide: true } } as never,
      ),
    ).resolves.toEqual({ id: 't-1' });
    expect(facade.createSportsTeam).toHaveBeenCalledWith(
      SCOPE.tenantId,
      teamDto,
    );
  });

  it('no handler on the four controllers carries @DurableMutation metadata, and the probe sees one that does', () => {
    for (const controller of [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
      ActivitiesSessionActionsController,
      ActivitiesSportsWritesController,
    ]) {
      expect({
        controller: controller.name,
        contracts: durableContracts(controller.prototype),
      }).toEqual({
        controller: controller.name,
        contracts: {},
      });
    }
    class ProbeController {
      @DurableMutation('ACTIVITY_PARTICIPATION_RECORD')
      write(): void {}
    }
    expect(Object.keys(durableContracts(ProbeController.prototype))).toEqual([
      'write',
    ]);
  });
});
