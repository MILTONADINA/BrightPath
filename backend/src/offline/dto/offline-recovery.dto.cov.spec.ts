import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { OfflineRecoveryAdmissionQueryDto } from './offline-recovery.dto';

describe('offline recovery admission query', () => {
  it('coerces limit', () => {
    expect(
      plainToInstance(OfflineRecoveryAdmissionQueryDto, {
        limit: '25',
        cursor: '1',
      }).limit,
    ).toBe(25);
  });
});
