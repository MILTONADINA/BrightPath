import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ApiProviderObservabilityReconcileDto } from './provider-callback.dto';

describe('provider callback reconcile dto', () => {
  it('coerces the reviewed receipt version from a query string', () => {
    const dto = plainToInstance(ApiProviderObservabilityReconcileDto, {
      intent_id: '00000000-0000-4000-8000-0000000000c1',
      base_version: '3',
      outcome: 'RECONCILED',
      reason: 'reviewed',
    });
    expect(dto.base_version).toBe(3);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
