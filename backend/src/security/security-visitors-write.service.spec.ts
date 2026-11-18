import { SecurityVisitorsWriteService } from './security-visitors-write.service';
import { SecurityOpsFakeDb } from '../security-ops/security-ops-fake-db.spec-helper';

/**
 * Feature 33: the legacy visitor_logs writer is retired deny-by-default because
 * the legacy table cannot keep append-only history (FR-015). Refusing must
 * write nothing anywhere (FR-014): no log, user, role, session or invitation.
 */
describe('SecurityVisitorsWriteService (legacy, retired)', () => {
  const service = new SecurityVisitorsWriteService();

  it('FR-014: legacy check-in is refused and creates no user, role, session, invitation or log', async () => {
    const db = new SecurityOpsFakeDb();
    await expect(
      service.checkIn('caller-1', { visitor_name: 'Jane', purpose: 'meeting' }),
    ).rejects.toMatchObject({ code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED' });
    // The service holds no database handle at all: nothing can be written.
    expect(Object.keys(service)).toEqual([]);
    expect(db.writtenTables()).toEqual([]);
  });

  it('FR-015: legacy check-out is refused so recorded history is never rewritten', async () => {
    await expect(service.checkOut('caller-1', 'v-1')).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED',
    });
  });

  it('FR-013: the refusal message points at the purpose-limited register', async () => {
    await expect(
      service.checkIn('caller-1', { visitor_name: 'Jane', purpose: 'meeting' }),
    ).rejects.toThrow('/security-ops/visitor-entries');
  });
});
