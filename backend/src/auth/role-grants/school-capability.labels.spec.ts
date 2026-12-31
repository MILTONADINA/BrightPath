import { SCHOOL_CAPABILITIES } from './school-capability.catalogue';
import { SCHOOL_CAPABILITY_LABELS } from './school-capability.labels';

/**
 * Feature 30 FR-095: the picker shows words, never ids. The check runs one way:
 * every catalogued id has a label and a group. A label whose id has left the
 * catalogue is only reported, so a narrowing of the catalogue breaks nothing.
 */
describe('school capability labels (FR-095)', () => {
  const ids = Object.keys(SCHOOL_CAPABILITIES);

  it.each(ids)('labels and groups %s', (id) => {
    const entry = SCHOOL_CAPABILITY_LABELS[id];
    expect(entry?.label.trim().length).toBeGreaterThan(0);
    expect(entry?.group.trim().length).toBeGreaterThan(0);
    expect(entry?.label).not.toContain(id);
    expect(entry?.label).not.toMatch(/_|\b[a-z]+\.[a-z_]+\b/);
  });

  it('gives no two capabilities of one group the same words', () => {
    const seen = ids.map((id) => {
      const entry = SCHOOL_CAPABILITY_LABELS[id];
      return `${entry?.group}|${entry?.label}`;
    });
    expect(seen).toHaveLength(new Set(seen).size);
  });

  it('reports labels of ids the catalogue no longer has', () => {
    const stale = Object.keys(SCHOOL_CAPABILITY_LABELS).filter(
      (id) => !Object.prototype.hasOwnProperty.call(SCHOOL_CAPABILITIES, id),
    );
    if (stale.length > 0)
      process.stdout.write(
        `warning: labels without a catalogued id: ${stale.join(', ')}\n`,
      );
    expect(Array.isArray(stale)).toBe(true);
  });
});
