import { ConflictException } from '@nestjs/common';
import { ClinicalBillingService } from './clinical-billing.service';
import {
  UnconfiguredBillingDispatch,
  type BillingCatalogPort,
  type BillingDispatchPort,
  type BillingPayerPort,
} from './clinical-billing.ports';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';
import { obligationDigest } from './clinical-billing.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011 (INV-CONC-002, INV-CONC-008) behaviour spec for the obligation hand-off
 * to finance. With no dispatch adapter the obligation records an indeterminate
 * outcome, a replay never dispatches again, and a new intent for the same
 * encounter and item is refused until the unknown outcome is reconciled.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const ACTOR = 'user-finance-1';
const LEARNER = 'stu-a';
const ENCOUNTER = 'visit-1';
const ITEM = 'svc-screening-basic';
const PAYER = 'payer-district-3';
const INTENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const INTENT_2 = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

const dto = (over: Partial<CreateClinicalObligationDto> = {}) =>
  Object.assign(new CreateClinicalObligationDto(), {
    learner_id: LEARNER,
    encounter_id: ENCOUNTER,
    intent_id: INTENT,
    service_item_ref: ITEM,
    currency_code: 'XOF',
    amount: '1500.00',
    payer_ref: PAYER,
    ...over,
  });

describe('FR-011 clinical obligation dispatch outcome', () => {
  let prisma: {
    students: { findFirst: jest.Mock };
    clinic_visits: { findFirst: jest.Mock };
    clinical_service_obligations: {
      findFirst: jest.Mock;
      create: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  const catalog: BillingCatalogPort = {
    isApprovedItem: jest.fn().mockResolvedValue(true),
  };
  const payers: BillingPayerPort = {
    payerHasAuthority: jest.fn().mockResolvedValue(true),
  };

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: ENCOUNTER, organization_id: SCHOOL }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({
          id: 'obl-fr011',
          obligation_state: 'open',
          amount: { toString: () => String(data.amount) },
          ...data,
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
  });

  const service = (dispatch?: BillingDispatchPort) =>
    new ClinicalBillingService(asPrisma(prisma), catalog, payers, dispatch);

  it('FR-011 with no dispatch adapter the obligation is recorded indeterminate and nothing is sent', async () => {
    const result = await service().createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(),
    );
    expect(prisma.clinical_service_obligations.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ dispatch_state: 'pending' }),
    });
    expect(prisma.clinical_service_obligations.updateMany).toHaveBeenCalledWith(
      {
        where: {
          id: 'obl-fr011',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          dispatch_state: 'pending',
        },
        data: { dispatch_state: 'indeterminate' },
      },
    );
    expect(result).toMatchObject({
      dispatch_state: 'indeterminate',
      replayed: false,
    });
    await expect(new UnconfiguredBillingDispatch().dispatch()).resolves.toBe(
      'indeterminate',
    );
  });

  it('FR-011 a configured adapter that confirms records sent, with the minimum reference only', async () => {
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    const result = await service(dispatch).createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(),
    );
    expect(dispatch.dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.dispatch).toHaveBeenCalledWith({
      tenantId: TENANT,
      organizationId: SCHOOL,
      obligationId: 'obl-fr011',
      intentId: INTENT,
    });
    expect(result.dispatch_state).toBe('sent');
  });

  it('FR-011 an adapter that throws is recorded indeterminate, never sent', async () => {
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockRejectedValue(new Error('timeout')),
    };
    const result = await service(dispatch).createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(),
    );
    expect(prisma.clinical_service_obligations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { dispatch_state: 'indeterminate' } }),
    );
    expect(result.dispatch_state).toBe('indeterminate');
  });

  it('FR-011 a replay of the same intent returns the stored state and never dispatches again', async () => {
    prisma.clinical_service_obligations.findFirst.mockResolvedValue({
      id: 'obl-fr011',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      encounter_id: ENCOUNTER,
      service_item_ref: ITEM,
      currency_code: 'XOF',
      amount: { toString: () => '1500.00' },
      payer_ref: PAYER,
      obligation_state: 'open',
      dispatch_state: 'indeterminate',
      effect_digest: obligationDigest(
        {
          tenantId: TENANT,
          organizationId: SCHOOL,
          actorId: ACTOR,
          intentId: INTENT,
        },
        LEARNER,
        ENCOUNTER,
        dto(),
      ),
    });
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    const result = await service(dispatch).createObligation(
      TENANT,
      ACTOR,
      SCOPE,
      dto(),
    );
    expect(dispatch.dispatch).not.toHaveBeenCalled();
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      dispatch_state: 'indeterminate',
      replayed: true,
    });
  });

  it('FR-011 a new intent for the same encounter and item is refused while an earlier dispatch is unreconciled', async () => {
    // First lookup is the intent lookup (none); the second finds the unreconciled row.
    prisma.clinical_service_obligations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'obl-earlier' });
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    await expect(
      service(dispatch).createObligation(
        TENANT,
        ACTOR,
        SCOPE,
        dto({ intent_id: INTENT_2 }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      prisma.clinical_service_obligations.findFirst,
    ).toHaveBeenLastCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        learner_id: LEARNER,
        encounter_id: ENCOUNTER,
        service_item_ref: ITEM,
        dispatch_state: { in: ['pending', 'indeterminate'] },
      },
      select: { id: true },
    });
    expect(prisma.clinical_service_obligations.create).not.toHaveBeenCalled();
    expect(dispatch.dispatch).not.toHaveBeenCalled();
  });

  it('FR-011 a lost recording race is refused rather than overwriting the outcome', async () => {
    prisma.clinical_service_obligations.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      service().createObligation(TENANT, ACTOR, SCOPE, dto()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-011 the changed-content intent still conflicts and dispatches nothing', async () => {
    prisma.clinical_service_obligations.findFirst.mockResolvedValue({
      id: 'obl-fr011',
      organization_id: SCHOOL,
      effect_digest: 'f'.repeat(64),
    });
    const dispatch: BillingDispatchPort = {
      dispatch: jest.fn().mockResolvedValue('sent'),
    };
    await expect(
      service(dispatch).createObligation(
        TENANT,
        ACTOR,
        SCOPE,
        dto({ amount: '9999.00' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(dispatch.dispatch).not.toHaveBeenCalled();
  });
});
