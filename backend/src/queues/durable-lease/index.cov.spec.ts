import * as barrel from './index';
import { DurableLeaseService } from './durable-lease.service';

describe('durable-lease barrel', () => {
  it('re-exports the lease service from its module', () => {
    expect(barrel.DurableLeaseService).toBe(DurableLeaseService);
  });
});
