import { ForbiddenException } from '@nestjs/common';
import {
  PRIVILEGED_ROUND_ROLES,
  assertRoundOwnership,
  buildRoundUpdateData,
} from './security-round-ownership.guard';

const ME = 'officer-a';
const OTHER = 'officer-b';

describe('security-round-ownership.guard', () => {
  describe('assertRoundOwnership', () => {
    it('allows the officer who owns the round', () => {
      expect(() =>
        assertRoundOwnership({ officer_id: ME }, ME, ['security']),
      ).not.toThrow();
    });

    it("rejects a plain officer targeting another officer's round", () => {
      expect(() =>
        assertRoundOwnership({ officer_id: OTHER }, ME, ['security']),
      ).toThrow(ForbiddenException);
    });

    it('rejects when the caller has no roles at all', () => {
      expect(() =>
        assertRoundOwnership({ officer_id: OTHER }, ME, undefined),
      ).toThrow(ForbiddenException);
    });

    it('fails closed on an unattributed (null officer_id) round', () => {
      expect(() =>
        assertRoundOwnership({ officer_id: null }, ME, ['security']),
      ).toThrow(ForbiddenException);
    });

    it.each(PRIVILEGED_ROUND_ROLES)(
      'allows a privileged %s to update any round',
      (role) => {
        expect(() =>
          assertRoundOwnership({ officer_id: OTHER }, ME, [role]),
        ).not.toThrow();
      },
    );

    // Guards against the two paths drifting apart: the offline sync runner
    // (sync-security-round.runner.ts) uses the same privileged set.
    it('privileged set is exactly admin + principal', () => {
      expect(PRIVILEGED_ROUND_ROLES).toEqual(['admin', 'principal']);
    });
  });

  describe('buildRoundUpdateData', () => {
    it('omits status and notes when the body does not supply them', () => {
      const data = buildRoundUpdateData({ checkpoint: 'Rear Gate' });
      expect(data).toEqual({ checkpoint: 'Rear Gate' });
      expect('status' in data).toBe(false);
      expect('notes' in data).toBe(false);
    });

    it('writes status and notes when supplied', () => {
      expect(
        buildRoundUpdateData({
          checkpoint: 'Rear Gate',
          status: 'issue',
          notes: 'lock forced',
        }),
      ).toEqual({
        checkpoint: 'Rear Gate',
        status: 'issue',
        notes: 'lock forced',
      });
    });

    it('never writes officer_id (no re-attribution on replay)', () => {
      const data = buildRoundUpdateData({
        checkpoint: 'Rear Gate',
        status: 'clear',
        notes: 'ok',
      }) as Record<string, unknown>;
      expect(data.officer_id).toBeUndefined();
    });
  });
});
