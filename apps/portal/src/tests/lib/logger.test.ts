/**
 * Tests for logger utility
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock backendApi before importing logger
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

import { logger, prodConsole } from '@/lib/logger';
import { backendApi } from '@/lib/api/backendApi';

describe('Logger', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('setLogLevel', () => {
    it('should change the log level', () => {
      // This should not throw
      expect(() => logger.setLogLevel('debug')).not.toThrow();
      expect(() => logger.setLogLevel('info')).not.toThrow();
      expect(() => logger.setLogLevel('warn')).not.toThrow();
      expect(() => logger.setLogLevel('error')).not.toThrow();
    });
  });

  describe('warn', () => {
    it('should log a warning when level is warn or lower', () => {
      logger.setLogLevel('warn');
      logger.warn('Test warning');
      expect(console.warn).toHaveBeenCalled();
    });

    it('should not log warnings when level is error', () => {
      logger.setLogLevel('error');
      logger.warn('Suppressed warning');
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('error', () => {
    it('should log an error with context', () => {
      logger.setLogLevel('error');
      logger.error('Test error', new Error('Something went wrong'), { userId: 'u1' });
      expect(console.error).toHaveBeenCalled();
    });

    it('should log an error with non-Error value', () => {
      logger.setLogLevel('error');
      logger.error('String error', 'just a string');
      expect(console.error).toHaveBeenCalled();
    });

    it('should attempt to log to database on error', async () => {
      logger.setLogLevel('error');
      logger.error('DB log error', new Error('test'), { tenantId: 't1', userId: 'u1' });
      // Give async logToDatabase time to execute
      await vi.waitFor(() => {
        expect(backendApi.post).toHaveBeenCalledWith('/logs/errors', expect.objectContaining({
          error_type: 'Error',
          tenant_id: 't1',
          user_id: 'u1',
        }));
      });
    });

    it('should handle database logging failure gracefully', async () => {
      vi.mocked(backendApi.post).mockRejectedValueOnce(new Error('DB down'));
      logger.setLogLevel('error');
      // Should not throw
      logger.error('Error with DB failure', new Error('test'));
      // Wait for the async call to complete
      await new Promise(resolve => setTimeout(resolve, 50));
      expect(console.error).toHaveBeenCalled();
    });

    it('should generate correlationId when not provided', () => {
      logger.setLogLevel('error');
      logger.error('No correlation id', new Error('test'));
      const call = vi.mocked(console.error).mock.calls[0][0] as string;
      expect(call).toContain('correlationId');
    });

    it('should use provided correlationId', () => {
      logger.setLogLevel('error');
      logger.error('With correlation', new Error('test'), { correlationId: 'abc123' });
      const call = vi.mocked(console.error).mock.calls[0][0] as string;
      expect(call).toContain('abc123');
    });

    it('should detect Auth error severity as high', async () => {
      logger.setLogLevel('error');
      const authError = new Error('Auth failed');
      authError.name = 'AuthError';
      logger.error('Auth error', authError);
      await vi.waitFor(() => {
        expect(backendApi.post).toHaveBeenCalledWith('/logs/errors', expect.objectContaining({
          metadata: expect.objectContaining({ severity: 'high' }),
        }));
      });
    });

    it('should detect Network error severity as critical', async () => {
      logger.setLogLevel('error');
      const netError = new Error('Network failure');
      netError.name = 'NetworkError';
      logger.error('Network error', netError);
      await vi.waitFor(() => {
        expect(backendApi.post).toHaveBeenCalledWith('/logs/errors', expect.objectContaining({
          metadata: expect.objectContaining({ severity: 'critical' }),
        }));
      });
    });
  });

  describe('context sanitization', () => {
    it('should redact sensitive keys in error context', () => {
      logger.setLogLevel('error');
      logger.error('Sensitive data', new Error('test'), {
        password: 'secret123',
        api_key: 'key-abc',
        token: 'jwt-token',
        userId: 'user1', // should not be redacted
      });
      const call = vi.mocked(console.error).mock.calls[0][0] as string;
      expect(call).toContain('[REDACTED]');
      expect(call).not.toContain('secret123');
      expect(call).not.toContain('key-abc');
      expect(call).not.toContain('jwt-token');
      expect(call).toContain('user1');
    });
  });
});

describe('prodConsole', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should have log, warn, error, info, debug methods', () => {
    expect(prodConsole.log).toBeInstanceOf(Function);
    expect(prodConsole.warn).toBeInstanceOf(Function);
    expect(prodConsole.error).toBeInstanceOf(Function);
    expect(prodConsole.info).toBeInstanceOf(Function);
    expect(prodConsole.debug).toBeInstanceOf(Function);
  });

  it('should call console.warn for warn', () => {
    prodConsole.warn('test warning');
    expect(console.warn).toHaveBeenCalledWith('test warning');
  });

  it('should call console.error for error', () => {
    prodConsole.error('test error');
    expect(console.error).toHaveBeenCalledWith('test error');
  });

  it('should not throw for log/info/debug', () => {
    expect(() => prodConsole.log('test')).not.toThrow();
    expect(() => prodConsole.info('test')).not.toThrow();
    expect(() => prodConsole.debug('test')).not.toThrow();
  });
});
