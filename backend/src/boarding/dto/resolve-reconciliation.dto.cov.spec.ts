import { plainToInstance } from 'class-transformer';
import { BoardingResolveReconciliationDto } from './resolve-reconciliation.dto';

describe('ResolveReconciliationDto', () => {
  it('coerces base_version from a string', () => {
    const dto = plainToInstance(BoardingResolveReconciliationDto, {
      reason: 'counted',
      base_version: '3',
      intent_id: '11111111-1111-4111-8111-111111111111',
    });
    expect(dto.base_version).toBe(3);
  });
});
