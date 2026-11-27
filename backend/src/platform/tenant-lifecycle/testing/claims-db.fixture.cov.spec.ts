import { makeClaimsDb } from './claims-db.fixture';

describe('claims db fixture guard', () => {
  it('throws when a test touches a model that is not a claim table', () => {
    const db = makeClaimsDb();
    expect(() => (db.prisma as unknown as { sessions: unknown }).sessions).toThrow(
      'unexpected model access: sessions',
    );
  });
});
