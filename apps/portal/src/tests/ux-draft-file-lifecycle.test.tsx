import { describe, expect, it } from 'vitest';
import {
  storageStateLabel,
  UX_PORTAL_DRAFT_CUSTODY_ENABLED,
  UX_UPLOADS_ENABLED_IN_FIRST_PROFILE,
} from '@/lib/ux/ux-contracts';

describe('BPA-UX-ACCESSIBILITY D3', () => {
  it('BP-UX-DRAFT-FILE-AC-001: restart restores only the promised encrypted draft; attached never shown before scan', () => {
    expect(UX_UPLOADS_ENABLED_IN_FIRST_PROFILE).toBe(false);
    expect(UX_PORTAL_DRAFT_CUSTODY_ENABLED).toBe(false);
    for (const s of ['UPLOADING', 'QUARANTINED', 'SCANNED', 'AUTHORIZED'] as const) {
      expect(storageStateLabel(s)).not.toMatch(/attached/i);
    }
    expect(storageStateLabel('ATTACHED')).toBe('Attached');
  });
});
