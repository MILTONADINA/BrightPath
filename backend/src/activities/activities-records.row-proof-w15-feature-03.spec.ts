import { readFileSync } from 'fs';
import { resolve } from 'path';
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
describe('feature 03 FR-009 row proof', () => {
  it('INV-CONC-008 FR-009 NOT_PROVEN (the replay identity is not bound to the catalogue_operation_id: activity rows carry intent_id/withdraw_intent_id but no operation column, so the same intent value is not distinguishable across two different activity operations and binding it needs a new column in supabase/migrations, outside backend/**): every mutating activity route declares ZERO_OR_ONE, and the withdrawal intent is bound to the actor, scope and guarded single-winner write', async () => {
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
