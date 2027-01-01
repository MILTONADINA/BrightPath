import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  AlumniOutcomesActivateMetricDto,
  AlumniOutcomesKillSwitchDto,
  AlumniOutcomesScopeQueryDto,
  AlumniOutcomesWithdrawMetricDto,
} from './alumni-outcomes-metric.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

describe('alumni metric dtos', () => {
  it('accepts a scope query and a partial activation body', async () => {
    const scope = plainToInstance(AlumniOutcomesScopeQueryDto, {
      organization_id: UUID,
    });
    expect(await validate(scope)).toHaveLength(0);
    const activate = plainToInstance(AlumniOutcomesActivateMetricDto, {
      organization_id: UUID,
      intent_id: UUID,
      name: 'Employment rate',
      min_cohort: 10,
    });
    expect(await validate(activate)).toHaveLength(0);
    expect(activate.min_cohort).toBe(10);
  });

  it('accepts a withdrawal and coerces the kill-switch version', async () => {
    const withdraw = plainToInstance(AlumniOutcomesWithdrawMetricDto, {
      organization_id: UUID,
      expected_version: 2,
      reason_code: 'CORRECTION_ISSUED',
      correction_ref: 'corr-1',
      intent_id: UUID,
    });
    expect(await validate(withdraw)).toHaveLength(0);
    const kill = plainToInstance(AlumniOutcomesKillSwitchDto, {
      organization_id: UUID,
      expected_version: '3',
      intent_id: UUID,
    });
    expect(await validate(kill)).toHaveLength(0);
    expect(kill.expected_version).toBe(3);
  });
});
