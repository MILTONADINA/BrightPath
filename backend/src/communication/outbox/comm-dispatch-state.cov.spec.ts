import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { projectResponse } from '../../common/validation/response-projection';
import { CommDispatchStateResponseDto } from '../dto/comm-outbox.dto';
import { COMM_CAPABILITY_GRANTS } from './comm-capability-grants';
import { CommDispatchStateService } from './comm-dispatch-state.service';
import {
  dispatchOutcome,
  toDispatchRecipientState,
} from './comm-dispatch-state.helper';

describe('dispatchOutcome', () => {
  it.each([
    ['failed', null, 'failed'],
    ['indeterminate', null, 'indeterminate'],
    ['suppressed', null, 'suppressed'],
    ['queued', null, 'pending'],
    ['dispatching', null, 'pending'],
    ['accepted', 'delivered', 'delivered'],
    ['accepted', 'undelivered', 'undelivered'],
    ['accepted', null, 'accepted'],
  ])('state %s / delivery %s -> %s', (state, delivery, expected) => {
    expect(dispatchOutcome({ state, delivery_state: delivery })).toBe(expected);
  });
});

describe('dispatch recipient-operation cost wire contract', () => {
  const row = {
    id: 'queue-row',
    recipient_operation_id: 'operation-row',
    recipient_relationship_id: 'relationship',
    channel: 'sms',
    state: 'accepted',
    delivery_state: null,
    suppression_reason: null,
    not_before: null,
    updated_at: new Date('2026-12-09T00:00:00Z'),
  };
  async function fixture(granted = true) {
    const outbox = jest.fn().mockResolvedValue([row]);
    const operations = jest.fn().mockResolvedValue([
      {
        id: 'operation-row',
        cost_minor: new Prisma.Decimal('90071992547409931234'),
        currency: 'KES',
      },
    ]);
    const module = await Test.createTestingModule({
      providers: [
        CommDispatchStateService,
        {
          provide: PrismaService,
          useValue: {
            comm_outbox: { findMany: outbox },
            comm_recipient_operations: { findMany: operations },
          },
        },
        {
          provide: COMM_CAPABILITY_GRANTS,
          useValue: { isGranted: async () => granted },
        },
      ],
    }).compile();
    return {
      service: module.get(CommDispatchStateService),
      outbox,
      operations,
    };
  }

  it('reads only the authorized dispatch operations and preserves all 20 minor-unit digits through response projection and JSON', async () => {
    const { service, outbox, operations } = await fixture();
    const result = await service.read('tenant', 'actor', 'intent', {
      organization_id: 'school',
      limit: 1,
    });
    expect(outbox).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant',
          organization_id: 'school',
          batch_intent_id: 'intent',
        },
        take: 2,
      }),
    );
    expect(operations).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant',
        organization_id: 'school',
        id: { in: ['operation-row'] },
        message: {
          tenant_id: 'tenant',
          organization_id: 'school',
          intent_id: 'intent',
        },
      },
      select: { id: true, cost_minor: true, currency: true },
      take: 1,
    });
    expect(result.items[0]).toMatchObject({
      cost_minor: '90071992547409931234',
      currency: 'KES',
    });
    expect(
      JSON.stringify(projectResponse(CommDispatchStateResponseDto, result)),
    ).toContain('"cost_minor":"90071992547409931234"');
    expect(result.items[0]).not.toHaveProperty('provider_reference');
  });

  it('represents an absent operation or an unverified currency as null, never zero', async () => {
    const { service, operations } = await fixture();
    operations.mockResolvedValue([]);
    const result = await service.read('tenant', 'actor', 'intent', {
      organization_id: 'school',
    });
    expect(result.items[0]).toMatchObject({ cost_minor: null, currency: null });
    expect(
      toDispatchRecipientState(row, {
        cost_minor: new Prisma.Decimal(0),
        currency: null,
      }),
    ).toMatchObject({ cost_minor: null, currency: null });
    expect(
      toDispatchRecipientState(row, {
        cost_minor: new Prisma.Decimal(0),
        currency: 'KES',
      }),
    ).toMatchObject({ cost_minor: '0', currency: 'KES' });
  });

  it.each(['0.5', '-1'])(
    'refuses inexact or negative minor units (%s) instead of rounding them',
    (amount) => {
      expect(() =>
        toDispatchRecipientState(row, {
          cost_minor: new Prisma.Decimal(amount),
          currency: 'KES',
        }),
      ).toThrow('COMM_OPERATION_COST_NOT_EXACT_MINOR_UNITS');
    },
  );

  it('denies before reading either persistence path when the capability is absent', async () => {
    const { service, outbox, operations } = await fixture(false);
    await expect(
      service.read('tenant', 'actor', 'intent', { organization_id: 'school' }),
    ).rejects.toThrow('COMM_CAPABILITY_NOT_GRANTED');
    expect(outbox).not.toHaveBeenCalled();
    expect(operations).not.toHaveBeenCalled();
  });
});
