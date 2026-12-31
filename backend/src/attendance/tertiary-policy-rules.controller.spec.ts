import { GUARDS_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TertiaryDraftRuleDto,
  TertiaryPublishRuleDto,
  TertiaryRuleQueryDto,
} from './dto/tertiary-policy-rule.dto';
import { TertiaryLifecycleRuntimeGuard } from './tertiary-lifecycle-runtime.guard';
import { TertiaryPolicyRulesController } from './tertiary-policy-rules.controller';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { FakeApprovers } from './tertiary-lifecycle-fake.spec-helper';
import { TertiaryRuleLifecycleService } from './tertiary-rule-lifecycle.service';

jest.mock('./tertiary-attendance-decisions.helper', () => ({
  ...jest.requireActual('./tertiary-attendance-decisions.helper'),
  resolveTertiaryActor: jest.fn().mockResolvedValue('actor'),
}));

const invalid = async (type: new () => object, body: object) =>
  (await validate(plainToInstance(type, body), { whitelist: true }))
    .map((error) => error.property)
    .sort();

describe('SL-RULE routes', () => {
  it('J148 delegates each route with the server-resolved actor, behind the release refusal', async () => {
    const prisma = asPrisma({});
    const service = new TertiaryRuleLifecycleService(
      prisma,
      new FakeApprovers(new Set()),
    );
    jest.spyOn(service, 'list').mockImplementation(jest.fn());
    jest.spyOn(service, 'draft').mockImplementation(jest.fn());
    jest.spyOn(service, 'publish').mockImplementation(jest.fn());
    const controller = new TertiaryPolicyRulesController(prisma, service);
    const req: RoleScopedRequest = { user: { sub: '' } };
    await controller.list(req, {});
    await controller.draft(req, {} as TertiaryDraftRuleDto);
    await controller.publish(req, 'r', {} as TertiaryPublishRuleDto);
    expect(service.list).toHaveBeenCalledWith('actor', {});
    expect(service.draft).toHaveBeenCalledWith('actor', {});
    expect(service.publish).toHaveBeenCalledWith('actor', 'r', {});
    const [first] = Reflect.getMetadata(
      GUARDS_METADATA,
      TertiaryPolicyRulesController,
    ) as unknown[];
    expect(first).toBe(TertiaryLifecycleRuntimeGuard);
  });

  it('J148 DTOs refuse an unknown kind, a non-object rule, a blank reason and a page above 100', async () => {
    await expect(
      invalid(TertiaryDraftRuleDto, {
        intent_id: 'x',
        kind: 'BAR',
        rule: 'text',
      }),
    ).resolves.toEqual(['intent_id', 'kind', 'rule']);
    await expect(
      invalid(TertiaryPublishRuleDto, {
        intent_id: '77777777-7777-4777-8777-777777777777',
        reason: ' ',
        effective_from: '2027-01-01',
      }),
    ).resolves.toEqual(['effective_from', 'reason']);
    await expect(
      invalid(TertiaryRuleQueryDto, { limit: 101, kind: 'BAR' }),
    ).resolves.toEqual(['kind', 'limit']);
  });
});
