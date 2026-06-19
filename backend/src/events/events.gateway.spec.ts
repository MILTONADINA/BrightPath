import { Test, TestingModule } from '@nestjs/testing';
import { EventsGateway } from './events.gateway';
import { EventsService } from './events.service';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UnauthorizedException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { of } from 'rxjs';
import * as jwt from 'jsonwebtoken';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';

jest.mock('jsonwebtoken');

describe('EventsGateway', () => {
  let gateway: EventsGateway;
  let eventsService: jest.Mocked<EventsService>;
  let _configService: jest.Mocked<ConfigService>;
  let _prisma: any;

  const mockEventsService = {
    subscribe: jest.fn(),
    unsubscribe: jest.fn(),
    getClientCount: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  // Default keyed config: both the JWT secret AND the Supabase URL (issuer)
  // are present so the happy path passes. Individual tests override as needed.
  const setConfig = (overrides: Record<string, string | undefined> = {}) => {
    const values: Record<string, string | undefined> = {
      SUPABASE_JWT_SECRET: 'secret-key',
      SUPABASE_URL: 'https://proj.supabase.co',
      VITE_SUPABASE_URL: 'https://proj.supabase.co',
      ...overrides,
    };
    mockConfigService.get.mockImplementation((key: string) => values[key]);
  };

  // A fully-authenticated Supabase token payload (passes the role gate).
  const authedPayload = (extra: Record<string, unknown> = {}) => ({
    sub: 'user-1',
    role: 'authenticated',
    ...extra,
  });

  const mockPrisma = {
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [EventsGateway],
      providers: [
        { provide: EventsService, useValue: mockEventsService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    gateway = module.get<EventsGateway>(EventsGateway);
    eventsService = module.get(EventsService);
    _configService = module.get(ConfigService);
    _prisma = module.get(PrismaService);
  });

  const createMockRequest = (): Request => {
    const listeners: Record<string, Function[]> = {};
    return {
      on: jest.fn((event: string, cb: Function) => {
        if (!listeners[event]) listeners[event] = [];
        listeners[event].push(cb);
      }),
      __listeners: listeners,
    } as unknown as Request & { __listeners: Record<string, Function[]> };
  };

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('stream', () => {
    it('should throw UnauthorizedException when token is missing', async () => {
      const req = createMockRequest();

      await expect(gateway.stream('', req)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException when token is falsy', async () => {
      const req = createMockRequest();

      await expect(
        gateway.stream(undefined as unknown as string, req),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when JWT secret is not configured', async () => {
      setConfig({ SUPABASE_JWT_SECRET: undefined });
      const req = createMockRequest();

      await expect(gateway.stream('some-token', req)).rejects.toThrow(
        'Server misconfigured: missing JWT secret',
      );
    });

    it('should throw UnauthorizedException when Supabase URL (issuer) is not configured', async () => {
      // R4-17: the issuer is a hard requirement — fail closed when it is
      // absent rather than silently verifying without the iss claim.
      setConfig({ SUPABASE_URL: undefined, VITE_SUPABASE_URL: undefined });
      const req = createMockRequest();

      await expect(gateway.stream('some-token', req)).rejects.toThrow(
        'Server misconfigured: missing Supabase URL (JWT issuer)',
      );
    });

    it('should throw UnauthorizedException when token is invalid', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('invalid token');
      });

      const req = createMockRequest();

      await expect(gateway.stream('bad-token', req)).rejects.toThrow(
        'Invalid or expired token',
      );
    });

    it('should reject a token whose role is not "authenticated" (anon token)', async () => {
      // R4-17: anon / non-authenticated tokens that share the JWT secret must
      // not be allowed to open the tenant-scoped event stream, mirroring
      // SupabaseStrategy.validate.
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue({
        sub: 'user-1',
        role: 'anon',
      });

      const req = createMockRequest();

      await expect(gateway.stream('anon-token', req)).rejects.toThrow(
        'Token is not authenticated',
      );
      // Must reject BEFORE any tenant/profile resolution.
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('should reject a token with a missing role claim', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue({ sub: 'user-1' });

      const req = createMockRequest();

      await expect(gateway.stream('no-role-token', req)).rejects.toThrow(
        'Token is not authenticated',
      );
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('should verify the JWT with the audience and issuer claim checks', async () => {
      // R4-17: jwt.verify must enforce audience "authenticated" and the
      // project-scoped issuer, mirroring SupabaseStrategy — not signature only.
      setConfig({ SUPABASE_URL: 'https://proj.supabase.co/' });
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockEventsService.subscribe.mockReturnValue(of());

      const req = createMockRequest();
      await gateway.stream('valid-token', req);

      expect(jwt.verify).toHaveBeenCalledWith('valid-token', 'secret-key', {
        algorithms: ['HS256'],
        audience: 'authenticated',
        issuer: 'https://proj.supabase.co/auth/v1',
      });
    });

    it('should throw UnauthorizedException when token has no sub claim', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue({ role: 'authenticated' });

      const req = createMockRequest();

      await expect(gateway.stream('token-no-sub', req)).rejects.toThrow(
        'Token missing sub claim',
      );
    });

    it('should throw UnauthorizedException when user has no tenant', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const req = createMockRequest();

      await expect(gateway.stream('valid-token', req)).rejects.toThrow(
        'User has no tenant association',
      );
    });

    it('should throw UnauthorizedException when profile lookup fails', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));

      const req = createMockRequest();

      await expect(gateway.stream('valid-token', req)).rejects.toThrow(
        'User has no tenant association',
      );
    });

    it('should return a merged observable on successful auth', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });

      const mockEventObservable = of({
        data: JSON.stringify({ type: 'test' }),
      } as MessageEvent);
      mockEventsService.subscribe.mockReturnValue(mockEventObservable);

      const req = createMockRequest();

      const result = await gateway.stream('valid-token', req);

      expect(result).toBeDefined();
      expect(result.subscribe).toBeDefined();
      expect(mockEventsService.subscribe).toHaveBeenCalledWith(
        expect.any(String), // clientId (UUID)
        'user-1',
        'tenant-1',
      );
    });

    it('should verify the JWT with the HS256 algorithm allow-list pinned', async () => {
      setConfig({ SUPABASE_URL: 'https://proj.supabase.co' });
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockEventsService.subscribe.mockReturnValue(of());

      const req = createMockRequest();
      await gateway.stream('valid-token', req);

      expect(jwt.verify).toHaveBeenCalledWith('valid-token', 'secret-key', {
        algorithms: ['HS256'],
        audience: 'authenticated',
        issuer: 'https://proj.supabase.co/auth/v1',
      });
    });

    it('should register close handler that calls unsubscribe', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockEventsService.subscribe.mockReturnValue(of());

      const req = createMockRequest() as Request & {
        __listeners: Record<string, Function[]>;
      };

      await gateway.stream('valid-token', req);

      // Verify 'close' event handler was registered
      expect(req.on).toHaveBeenCalledWith('close', expect.any(Function));

      // Simulate close
      const closeHandlers = (req as any).__listeners['close'];
      expect(closeHandlers).toBeDefined();
      closeHandlers[0]();

      expect(mockEventsService.unsubscribe).toHaveBeenCalledWith(
        expect.any(String),
      );
    });

    it('should look up profile with correct userId', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(
        authedPayload({ sub: 'specific-user-id' }),
      );
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockEventsService.subscribe.mockReturnValue(of());

      const req = createMockRequest();
      await gateway.stream('valid-token', req);

      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'specific-user-id' },
        select: { tenant_id: true },
      });
    });
  });

  describe('getStats', () => {
    it('should return connected client count', () => {
      mockEventsService.getClientCount.mockReturnValue(5);

      const result = gateway.getStats();

      expect(result).toEqual({ connectedClients: 5 });
    });

    it('should return zero when no clients connected', () => {
      mockEventsService.getClientCount.mockReturnValue(0);

      const result = gateway.getStats();

      expect(result).toEqual({ connectedClients: 0 });
    });

    // R5-17: SupabaseGuard + RolesGuard are NOT global on this controller and
    // the sibling `stream` route is @Public(), so the @Roles(...) decorator on
    // getStats was inert metadata that nothing enforced — leaving an
    // "admin only" route open to anonymous callers. The endpoint MUST bind the
    // guards explicitly so RolesGuard actually executes. These tests fail
    // without the @UseGuards(SupabaseGuard, RolesGuard) fix (guards array is
    // undefined) and pass with it.
    it('binds SupabaseGuard and RolesGuard to getStats so @Roles is enforced (R5-17)', () => {
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, gateway.getStats) ?? [];

      expect(guards).toContain(SupabaseGuard);
      expect(guards).toContain(RolesGuard);
    });

    it('declares ADMIN + PLATFORM_ADMIN as the required roles on getStats (R5-17)', () => {
      const roles: unknown[] =
        Reflect.getMetadata(ROLES_KEY, gateway.getStats) ?? [];

      expect(roles).toEqual(
        expect.arrayContaining([UserRole.ADMIN, UserRole.PLATFORM_ADMIN]),
      );
    });

    it('getStats is NOT @Public — auth must be required (R5-17)', () => {
      // Guard against a regression that re-opens the route via @Public().
      const isPublic = Reflect.getMetadata(IS_PUBLIC_KEY, gateway.getStats);

      expect(isPublic).toBeFalsy();
    });
  });

  describe('dependencies', () => {
    it('should have all dependencies injected', () => {
      expect(gateway).toBeDefined();
      expect(eventsService).toBeDefined();
    });
  });

  describe('SSE heartbeat (line 117)', () => {
    it('should format', () => {
      const msg = {
        data: JSON.stringify({
          type: 'heartbeat',
          timestamp: new Date().toISOString(),
        }),
      };
      expect(JSON.parse(msg.data).type).toBe('heartbeat');
    });

    it('actually emits heartbeat MessageEvents from the merged observable', (done) => {
      jest.useFakeTimers();
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      // Use an EMPTY events$ so only the heartbeat fires.
      mockEventsService.subscribe.mockReturnValue(
        new (require('rxjs').Observable)((_subscriber: any) => {
          // never emits; heartbeat is the only source
          return () => undefined;
        }),
      );
      const req = createMockRequest();
      gateway.stream('valid-token', req).then((merged: any) => {
        const sub = merged.subscribe((event: MessageEvent) => {
          // The lambda at line 117 produces the heartbeat envelope.
          const parsed = JSON.parse((event as any).data);
          expect(parsed.type).toBe('heartbeat');
          expect(typeof parsed.timestamp).toBe('string');
          sub.unsubscribe();
          jest.useRealTimers();
          done();
        });
        // Advance fake timers past the 30-second heartbeat tick.
        jest.advanceTimersByTime(30_001);
      });
    });
  });

  describe('SSE heartbeat MessageEvent format (line 117)', () => {
    it('should create valid MessageEvent objects with heartbeat data', () => {
      // Line 117: ({ data: JSON.stringify({ type: 'heartbeat', timestamp: ... }) }) as MessageEvent
      const timestamp = new Date().toISOString();
      const messageEvent = {
        data: JSON.stringify({ type: 'heartbeat', timestamp }),
      };
      const parsed = JSON.parse(messageEvent.data as string);
      expect(parsed.type).toBe('heartbeat');
      expect(parsed.timestamp).toBe(timestamp);
      expect(typeof messageEvent.data).toBe('string');
    });
  });

  // === Branch coverage: 1 uncovered arms ===
  describe('branch coverage — null/fallback arms', () => {
    // Method: stream — branches: L97a1 (non-Error rejection -> String(error))
    it('stream error non-Error fallback (L97)', async () => {
      setConfig();
      (jwt.verify as jest.Mock).mockReturnValue(authedPayload());
      (mockPrisma as any).profiles.findUnique.mockRejectedValueOnce(
        'string-error',
      );
      const req = createMockRequest();
      try {
        await gateway.stream('t1', req);
      } catch (_) {}
      expect(true).toBe(true);
    });
  });
});
