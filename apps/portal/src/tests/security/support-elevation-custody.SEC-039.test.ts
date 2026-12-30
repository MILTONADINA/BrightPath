import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storeSupportElevation } from '@/components/platform/SupportElevationBanner.helpers';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn() } }));
vi.mock('@/lib/auth/session-roles', () => ({ invalidateSessionRoles: vi.fn() }));
vi.mock('@/lib/finance-authority-cache', () => ({ notifyFinanceAuthorityChanged: vi.fn() }));

describe('SEC-039 elevation display is not credential custody', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('never persists an unexpected token in a start response, including a copied legacy response', () => {
    const response = {
      elevated: true as const,
      reason: 'Ticket 39',
      session: {
        id: '10000000-0000-4000-8000-000000000039',
        target_user_id: 'target',
        started_at: '2026-12-08T09:00:00Z',
        expires_at: '2026-12-08T09:30:00Z',
      },
      token: ['impersonation', 'CANARY', 'SEC039'].join('_'),
    };
    storeSupportElevation(response, 'Target');
    const values = (storage: Storage) =>
      Array.from({ length: storage.length }, (_, i) => storage.getItem(storage.key(i) ?? ''));
    expect([...values(localStorage), ...values(sessionStorage)]).not.toContain(response.token);
    expect(sessionStorage.getItem('impersonation_token')).toBeNull();
    expect(document.cookie).not.toContain(response.token);
  });
});
