import { asTx } from '../../common/testing/prisma-double.spec-helper';
import { withAccessAuthority, type AccessActor } from './access-governance';

const actor: AccessActor = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  schoolId: '10000000-0000-4000-8000-000000000002',
  userId: '10000000-0000-4000-8000-000000000003',
  family: 'lms.guardian_access',
};

describe.each(['lms.guardian_access', 'lms.accommodations'] as const)(
  'FR-009.b %s',
  (family) => {
    function setup() {
      let granted = true;
      const lock = jest.fn().mockResolvedValue(1);
      const tx = asTx({
        $executeRaw: lock,
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ has_verified_factor: false }]),
      });
      const approver = {
        isNamedApprover: jest.fn(() => Promise.resolve(granted)),
      };
      const write = jest.fn().mockResolvedValue('written');
      const previous = jest.fn().mockResolvedValue('replayed');
      const run = (replay = false) =>
        withAccessAuthority(
          tx,
          approver,
          { ...actor, family },
          async (start) => {
            if (replay) return previous();
            start();
            return write();
          },
        );
      return {
        lock,
        tx,
        approver,
        write,
        previous,
        run,
        revoke: () => {
          granted = false;
        },
      };
    }
    it('losing the grant during the lock wait prevents a write or a replay', async () => {
      const w = setup();
      w.lock.mockImplementationOnce(() => {
        w.revoke();
        return Promise.resolve(1);
      });
      await expect(w.run()).rejects.toMatchObject({ provenNoEffect: true });
      await expect(w.run(true)).rejects.toMatchObject({ provenNoEffect: true });
      expect(w.approver.isNamedApprover).toHaveBeenCalledWith(
        actor.schoolId,
        family,
        actor.userId,
        w.tx,
      );
      expect(w.previous).not.toHaveBeenCalled();
      expect(w.write).not.toHaveBeenCalled();
    });
    it('does not mark a failed write as safe to retry', async () => {
      const w = setup();
      const failure = new Error('indeterminate');
      w.write.mockRejectedValueOnce(failure);
      await expect(w.run()).rejects.toBe(failure);
      expect(failure).not.toHaveProperty('provenNoEffect');
    });
  },
);
