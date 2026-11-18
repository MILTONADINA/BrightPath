import { Prisma } from '@prisma/client';
import { replayUniqueViolation } from './graph-api-replay-store-helper';

describe('replayUniqueViolation', () => {
  it('builds a P2002 with and without a target', () => {
    const bare = replayUniqueViolation();
    const targeted = replayUniqueViolation(['tenant_id', 'intent_id']);
    expect(bare).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(bare.code).toBe('P2002');
    expect(targeted.meta).toEqual({ target: ['tenant_id', 'intent_id'] });
  });
});
