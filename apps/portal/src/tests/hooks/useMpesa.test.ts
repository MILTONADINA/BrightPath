import { describe, it, expect, beforeAll } from 'vitest';
import { getConfig, initializeConfig } from '@/lib/config';

describe('M-Pesa Configuration', () => {
  // Initialize config before running tests
  beforeAll(() => {
    initializeConfig();
  });

  it('should have correct polling interval from config', () => {
    const config = getConfig();
    
    expect(config.payment.mpesa.pollInterval).toBeDefined();
    expect(typeof config.payment.mpesa.pollInterval).toBe('number');
    expect(config.payment.mpesa.pollInterval).toBeGreaterThan(0);
  });

  it('should have M-Pesa settings defined', () => {
    const config = getConfig();
    
    expect(config.payment.mpesa).toBeDefined();
    expect(config.payment.mpesa.enabled).toBeDefined();
    expect(config.payment.mpesa.sandboxMode).toBeDefined();
    expect(config.payment.mpesa.callbackTimeout).toBeDefined();
  });
});
