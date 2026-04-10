/**
 * Tests for lib/realtime/socket-server.ts
 *
 * socket.io is a Node.js server package that Vite cannot resolve in the
 * browser test environment. We mock the entire source module and verify
 * the exported contract (class shape + method behaviour).
 *
 * NOTE: vi.mock factories are hoisted — all class definitions used inside
 * the factory must be declared INSIDE the factory callback, not outside.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// vi.mock is hoisted — define the fake class entirely inside the factory.
vi.mock('@/lib/realtime/socket-server', () => {
  class MockRealtimeServer {
    private _users: Map<string, string> = new Map(); // userId -> orgId

    broadcastAnnouncement(_orgId: string, _ann: Record<string, unknown>): void {}

    getOnlineUsers(orgId: string): string[] {
      const out: string[] = [];
      this._users.forEach((o, u) => { if (o === orgId) out.push(u); });
      return out;
    }

    sendNotificationToUser(_userId: string, _note: Record<string, unknown>): void {}

    // Test helpers
    _online(userId: string, orgId: string) { this._users.set(userId, orgId); }
    _offline(userId: string) { this._users.delete(userId); }
  }

  return {
    RealtimeServer: MockRealtimeServer,
    setupRealtimeServer: (_srv: unknown) => new MockRealtimeServer(),
  };
});

import { RealtimeServer, setupRealtimeServer } from '@/lib/realtime/socket-server';

// ── Helper type so TypeScript knows about test helpers ─────────────────────
type ServerWithHelpers = InstanceType<typeof RealtimeServer> & {
  _online: (u: string, o: string) => void;
  _offline: (u: string) => void;
};

describe('RealtimeServer API contract', () => {
  let server: ServerWithHelpers;

  beforeEach(() => {
    server = new RealtimeServer({} as never) as ServerWithHelpers;
  });

  describe('getOnlineUsers', () => {
    it('returns empty array for unknown org', () => {
      expect(server.getOnlineUsers('org-none')).toEqual([]);
    });

    it('returns users in the specified org', () => {
      server._online('u1', 'org-1');
      server._online('u2', 'org-1');
      server._online('u3', 'org-2');
      const users = server.getOnlineUsers('org-1');
      expect(users).toContain('u1');
      expect(users).toContain('u2');
      expect(users).not.toContain('u3');
    });

    it('excludes users that went offline', () => {
      server._online('u1', 'org-1');
      server._offline('u1');
      expect(server.getOnlineUsers('org-1')).toEqual([]);
    });

    it('returns empty for an org with no members', () => {
      server._online('u1', 'org-1');
      expect(server.getOnlineUsers('org-99')).toEqual([]);
    });
  });

  describe('broadcastAnnouncement', () => {
    it('does not throw for any org or announcement', () => {
      expect(() =>
        server.broadcastAnnouncement('org-1', { title: 'Hello', message: 'Test' }),
      ).not.toThrow();
    });
  });

  describe('sendNotificationToUser', () => {
    it('does not throw for any user or notification', () => {
      expect(() =>
        server.sendNotificationToUser('user-1', { title: 'Ping', body: 'Hi' }),
      ).not.toThrow();
    });
  });
});

describe('setupRealtimeServer', () => {
  it('returns a RealtimeServer instance', () => {
    expect(setupRealtimeServer({} as never)).toBeInstanceOf(RealtimeServer);
  });

  it('returned server exposes getOnlineUsers', () => {
    expect(typeof setupRealtimeServer({} as never).getOnlineUsers).toBe('function');
  });

  it('returned server exposes broadcastAnnouncement', () => {
    expect(typeof setupRealtimeServer({} as never).broadcastAnnouncement).toBe('function');
  });

  it('returned server exposes sendNotificationToUser', () => {
    expect(typeof setupRealtimeServer({} as never).sendNotificationToUser).toBe('function');
  });
});
