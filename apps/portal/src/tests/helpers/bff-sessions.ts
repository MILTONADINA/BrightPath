import { vi } from 'vitest';
import { BffSessionsClient, type BffSessionItem } from '@/lib/web-session/bff-sessions-client';

export const currentSession: BffSessionItem = {
  revokeRef: 'current_session_reference', surface: 'web', deviceClass: 'desktop',
  lastActiveHour: new Date('2026-06-15T00:00:00Z'), current: true,
};
export const otherSession: BffSessionItem = {
  revokeRef: 'other_session_reference_1', surface: 'native', deviceClass: 'mobile',
  lastActiveHour: new Date('2026-06-15T00:00:00Z'), current: false,
};

export function mockBffSessions() {
  const list = vi.spyOn(BffSessionsClient.prototype, 'list').mockResolvedValue({
    kind: 'ok', page: { items: [currentSession, otherSession], nextCursor: null },
  });
  const revoke = vi.spyOn(BffSessionsClient.prototype, 'revoke').mockResolvedValue({
    outcome: 'revoked', sessionEnded: false,
  });
  const revokeAll = vi.spyOn(BffSessionsClient.prototype, 'revokeAll').mockResolvedValue({
    outcome: 'revoked', sessionEnded: true,
  });
  return { list, revoke, revokeAll };
}
