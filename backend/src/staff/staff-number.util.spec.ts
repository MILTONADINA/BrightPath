import { generateStaffNumber } from './staff-number.util';

describe('generateStaffNumber', () => {
  it('mints high-entropy codes that differ across two same-millisecond calls', () => {
    // Freeze the clock so the timestamp component is identical — the crypto
    // suffix is what must keep two batch rows from colliding on the legacy
    // slice(-6) space (violating @@unique[tenant_id, staff_number]).
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_700_000_000_000);
    try {
      const a = generateStaffNumber();
      const b = generateStaffNumber();
      expect(a).not.toBe(b);
      expect(a).toMatch(/^STAFF-[0-9A-Z]+-[0-9A-Z]{4}$/);
    } finally {
      now.mockRestore();
    }
  });
});
