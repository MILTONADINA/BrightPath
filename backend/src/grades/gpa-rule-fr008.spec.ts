import {
  ConflictException,
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GpaRuleService } from './gpa-rule.service';
import { GpaRuleController } from './gpa-rule.controller';
import { ActivateGpaRuleDto } from './dto/gpa-rule.dto';

/**
 * FR-008 / US-90.4 (BP-BLUEPRINT-0582-001). An incomplete GPA rule is refused and
 * names the missing element(s); nothing is defaulted. Exercised through the service
 * and the controller route.
 */

const INTENT = '6f1c2a7e-9b1d-4c6e-8a2f-3d4e5f607182';
const TENANT = 'tenant-A';
const USER = 'admin-1';

const COMPLETE = {
  publication_states: 'published',
  periods: 'all_terms',
  attempted_vs_earned: 'earned_credits',
  transfer: 'include',
  failed: 'include_zero',
  withdrawn: 'exclude',
  incomplete: 'exclude',
  repeats: 'latest_attempt',
  amnesty: 'none',
  programme_change: 'carry_forward',
  rounding: 'half_up_2dp',
};

const dto = (treatments: Record<string, unknown>): ActivateGpaRuleDto =>
  ({ intent_id: INTENT, treatments }) as ActivateGpaRuleDto;

function setup(
  opts: {
    latest?: { version_no: number } | null;
    stored?: { treatments: Record<string, unknown> } | null;
    replay?: { treatments: Record<string, unknown> } | null;
    createError?: unknown;
  } = {},
) {
  const tx = {
    gpa_rule_versions: {
      findFirst: jest.fn().mockResolvedValue(opts.latest ?? null),
      create: jest
        .fn()
        .mockImplementation(({ data }) =>
          opts.createError
            ? Promise.reject(opts.createError)
            : Promise.resolve({ id: 'rule-1', ...data }),
        ),
    },
  };
  const prisma = {
    gpa_rule_versions: {
      findFirst: jest.fn().mockImplementation(({ where }) => {
        if (where.intent_id) return Promise.resolve(opts.replay ?? null);
        return Promise.resolve(opts.stored ?? null);
      }),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const service = new GpaRuleService(prisma as never, audit as never);
  return { service, prisma, tx, audit };
}

describe('FR-008 GPA rule completeness is refused, never defaulted', () => {
  it('FR-008 stores a complete rule as the next version with audit in the same transaction', async () => {
    const { service, tx, audit } = setup({ latest: { version_no: 2 } });
    const row = await service.activateRuleVersion(TENANT, USER, dto(COMPLETE));
    expect(row).toMatchObject({
      version_no: 3,
      tenant_id: TENANT,
      created_by: USER,
    });
    expect(
      tx.gpa_rule_versions.create.mock.calls[0][0].data.treatments,
    ).toEqual(COMPLETE);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        action: 'CREATE',
        resourceType: 'GpaRuleVersion',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-008 refuses an incomplete rule with 422 naming every missing element and writes nothing', async () => {
    const { service, tx, audit } = setup();
    const partial = { ...COMPLETE } as Record<string, unknown>;
    delete partial.amnesty;
    delete partial.repeats;
    const error = await service
      .activateRuleVersion(TENANT, USER, dto(partial))
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GPA.RULE.INCOMPLETE',
        missing: ['repeats', 'amnesty'],
      },
    );
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-008 refuses a blank element as unstated rather than storing it', async () => {
    const { service, tx } = setup();
    const blank = { ...COMPLETE, rounding: '   ' };
    const error = await service
      .activateRuleVersion(TENANT, USER, dto(blank))
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        missing: ['rounding'],
      },
    );
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-008 refuses an unknown treatment key by name instead of storing it', async () => {
    const { service, tx } = setup();
    await expect(
      service.activateRuleVersion(
        TENANT,
        USER,
        dto({ ...COMPLETE, all_semesters: 'yes' }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
  });

  it('FR-008 read refuses GPA.RULE.MISSING when no rule has been activated', async () => {
    const { service } = setup({ stored: null });
    const error = await service.getCurrentRule(TENANT).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GPA.RULE.MISSING',
      },
    );
  });

  it('FR-008 read refuses a stored rule that is incomplete (legacy row) and names the gap', async () => {
    const legacy = { ...COMPLETE } as Record<string, unknown>;
    delete legacy.transfer;
    const { service } = setup({ stored: { treatments: legacy } });
    const error = await service.getCurrentRule(TENANT).catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      {
        code: 'GPA.RULE.INCOMPLETE',
        missing: ['transfer'],
      },
    );
  });

  it('FR-008 replays the same intent without a second version', async () => {
    const { service, tx, audit } = setup({ replay: { treatments: COMPLETE } });
    await service.activateRuleVersion(TENANT, USER, dto(COMPLETE));
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-008 refuses reuse of an intent_id for a different rule', async () => {
    const { service } = setup({ replay: { treatments: COMPLETE } });
    await expect(
      service.activateRuleVersion(
        TENANT,
        USER,
        dto({ ...COMPLETE, rounding: 'none' }),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-008 maps a concurrent duplicate version (P2002) to a conflict', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const { service } = setup({ createError: p2002 });
    await expect(
      service.activateRuleVersion(TENANT, USER, dto(COMPLETE)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-008 route: POST activates and GET current reads for the authenticated tenant', async () => {
    const { service } = setup({ stored: null });
    const activate = jest
      .spyOn(service, 'activateRuleVersion')
      .mockResolvedValue({ version_no: 1 } as never);
    const current = jest
      .spyOn(service, 'getCurrentRule')
      .mockResolvedValue({ version_no: 1 } as never);
    const controller = new GpaRuleController(service);
    const req = { user: { tenant_id: TENANT, sub: USER } };
    await controller.activateRule(dto(COMPLETE), req as never);
    controller.currentRule(req as never);
    expect(activate).toHaveBeenCalledWith(TENANT, USER, expect.any(Object));
    expect(current).toHaveBeenCalledWith(TENANT);
  });
});

describe('BP-BLUEPRINT-0582-001 FR-008 a missing rule element refuses the calculation and names it', () => {
  it('BP-BLUEPRINT-0582-001 FR-008 an empty treatments object is refused naming all eleven elements, with no default filled in', async () => {
    const { service, tx } = setup();
    const error = await service
      .activateRuleVersion(TENANT, USER, dto({}))
      .catch((e: unknown) => e);
    const body = (error as UnprocessableEntityException).getResponse() as {
      code: string;
      missing: string[];
    };
    expect(body.code).toBe('GPA.RULE.INCOMPLETE');
    expect(body.missing).toEqual(Object.keys(COMPLETE));
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0582-001 FR-008 an explicit null for the failed-course and repeat elements is refused as unstated', async () => {
    const { service, tx } = setup();
    const error = await service
      .activateRuleVersion(
        TENANT,
        USER,
        dto({ ...COMPLETE, failed: null, repeats: null }),
      )
      .catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GPA.RULE.INCOMPLETE', missing: ['failed', 'repeats'] },
    );
    expect(tx.gpa_rule_versions.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0582-001 FR-008 reading a stored rule whose repeat treatment is outside the vocabulary refuses instead of assuming a retake treatment', async () => {
    const { service } = setup({
      stored: { treatments: { ...COMPLETE, repeats: 'best_attempt' } },
    });
    const error = await service.getCurrentRule(TENANT).catch((e: unknown) => e);
    expect((error as UnprocessableEntityException).getResponse()).toMatchObject(
      { code: 'GPA.RULE.INVALID_VALUE', invalid: ['repeats'] },
    );
  });
});
