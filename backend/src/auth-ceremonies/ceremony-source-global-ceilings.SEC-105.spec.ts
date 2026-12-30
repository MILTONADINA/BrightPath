/**
 * SEC-105 / BP-IDENTITY-RECOVERY-001 / feature 05 FR-013: the per-source and
 * platform-wide ceremony counts carry their own maxima, so a duration-sized
 * value cannot silently disable the budget it configures.
 */
import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';

describe('SEC-105 native ceremony source and global count ceilings', () => {
  it.each([
    ['AUTH_CEREMONY_SOURCE_LIMIT', 'sourceLimit', 10_000],
    ['AUTH_CEREMONY_GLOBAL_LIMIT', 'globalLimit', 100_000],
  ] as const)(
    '[SEC-105] %s accepts its ceiling and refuses anything above by name',
    (name, field, max) => {
      for (const accepted of [1, max]) {
        const result = loadCeremonyConfig({
          ...APPROVED_ENV,
          [name]: String(accepted),
        });
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error('in-range configuration refused');
        expect(result.config[field]).toBe(accepted);
      }
      for (const refused of [max + 1, 2_592_000, 999_999_999]) {
        expect(
          loadCeremonyConfig({ ...APPROVED_ENV, [name]: String(refused) }),
        ).toEqual({ ok: false, invalid: [name] });
      }
    },
  );
});
