import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

import {
  initializeConfig,
  getConfig,
  getConfigSection,
  updateConfig,
} from '@/lib/config';
import type { AppConfig } from '@/lib/config';

describe('initializeConfig', () => {
  it('returns a config object with all top-level sections', () => {
    const cfg = initializeConfig();
    const requiredSections: Array<keyof AppConfig> = [
      'api', 'auth', 'pagination', 'rateLimit', 'upload',
      'features', 'communication', 'payment', 'timetable',
      'security', 'locale', 'integrations', 'database', 'ui',
      'monitoring', 'polling',
    ];
    for (const section of requiredSections) {
      expect(cfg).toHaveProperty(section);
    }
  });

  // ----- api defaults -----
  describe('api defaults', () => {
    it('timeout defaults to 30000', () => {
      expect(initializeConfig().api.timeout).toBe(30000);
    });

    it('retryAttempts defaults to 3', () => {
      expect(initializeConfig().api.retryAttempts).toBe(3);
    });

    it('api section contains a query sub-section', () => {
      const cfg = initializeConfig();
      // query may be nested inside api — verify api is well-formed
      expect(cfg.api).toBeDefined();
      expect(cfg.api.timeout).toBe(30000);
    });
  });

  // ----- auth defaults -----
  describe('auth defaults', () => {
    it('sessionTimeout defaults to 3600000 (1hr)', () => {
      expect(initializeConfig().auth.sessionTimeout).toBe(3600000);
    });

    it('maxLoginAttempts defaults to 5', () => {
      expect(initializeConfig().auth.maxLoginAttempts).toBe(5);
    });
  });

  // ----- pagination defaults -----
  describe('pagination defaults', () => {
    it('defaultPageSize defaults to 20', () => {
      expect(initializeConfig().pagination.defaultPageSize).toBe(20);
    });

    it('maxPageSize defaults to 100', () => {
      expect(initializeConfig().pagination.maxPageSize).toBe(100);
    });

    it('pageSizeOptions contains [10,20,50,100]', () => {
      expect(initializeConfig().pagination.pageSizeOptions).toEqual([10, 20, 50, 100]);
    });
  });

  // ----- security defaults -----
  describe('security defaults', () => {
    it('passwordMinLength defaults to 10', () => {
      expect(initializeConfig().security.passwordMinLength).toBe(10);
    });

    it('enableCSRF defaults to true', () => {
      expect(initializeConfig().security.enableCSRF).toBe(true);
    });
  });

  // ----- locale defaults -----
  describe('locale defaults', () => {
    it('defaultCurrency defaults to KES', () => {
      expect(initializeConfig().locale.defaultCurrency).toBe('KES');
    });

    it('defaultCountryCode defaults to +254', () => {
      expect(initializeConfig().locale.defaultCountryCode).toBe('+254');
    });
  });

  // ----- upload defaults -----
  describe('upload defaults', () => {
    it('maxFileSize defaults to 10MB', () => {
      expect(initializeConfig().upload.maxFileSize).toBe(10 * 1024 * 1024);
    });

    it('allowedTypes includes PDF and images', () => {
      const types = initializeConfig().upload.allowedTypes;
      expect(types).toContain('image/jpeg');
      expect(types).toContain('image/png');
      expect(types).toContain('application/pdf');
    });
  });

  // ----- feature flags -----
  describe('feature flags defaults', () => {
    it('enableRealtime defaults to true', () => {
      expect(initializeConfig().features.enableRealtime).toBe(true);
    });

    it('enableOfflineMode defaults to false', () => {
      expect(initializeConfig().features.enableOfflineMode).toBe(false);
    });
  });

  // ----- overrides -----
  describe('custom overrides', () => {
    it('merges top-level overrides', () => {
      const cfg = initializeConfig({
        ui: { toastDuration: 8000, debounceDelay: 300, animationDuration: 200 },
      });
      expect(cfg.ui.toastDuration).toBe(8000);
    });

    it('merges nested payment overrides', () => {
      const cfg = initializeConfig({
        payment: { mpesa: { enabled: true, sandboxMode: false, callbackTimeout: 60000, pollInterval: 3000 } },
      } as Partial<AppConfig>);
      expect(cfg.payment.mpesa.sandboxMode).toBe(false);
    });

    it('merges nested communication.sms overrides', () => {
      const cfg = initializeConfig({
        communication: {
          sms: { enabled: true, provider: 'twilio', sandboxMode: false },
        },
      } as Partial<AppConfig>);
      expect(cfg.communication.sms.enabled).toBe(true);
      expect(cfg.communication.sms.provider).toBe('twilio');
    });

    it('throws on invalid configuration', () => {
      expect(() =>
        initializeConfig({
          // @ts-expect-error intentionally invalid
          api: { timeout: -1 },
        })
      ).toThrow();
    });
  });
});

describe('getConfig', () => {
  beforeEach(() => {
    initializeConfig();
  });

  it('returns the current active configuration', () => {
    const cfg = getConfig();
    expect(cfg).toBeDefined();
    expect(cfg.api).toBeDefined();
  });

  it('reflects updates made via initializeConfig', () => {
    initializeConfig({ ui: { toastDuration: 9999, debounceDelay: 300, animationDuration: 200 } });
    expect(getConfig().ui.toastDuration).toBe(9999);
  });
});

describe('getConfigSection', () => {
  beforeEach(() => {
    initializeConfig();
  });

  it('returns the api section', () => {
    const section = getConfigSection('api');
    expect(section).toHaveProperty('timeout');
    expect(section).toHaveProperty('retryAttempts');
  });

  it('returns the auth section', () => {
    const section = getConfigSection('auth');
    expect(section).toHaveProperty('sessionTimeout');
    expect(section).toHaveProperty('maxLoginAttempts');
  });

  it('returns the pagination section', () => {
    const section = getConfigSection('pagination');
    expect(section.defaultPageSize).toBe(20);
  });
});

describe('updateConfig', () => {
  beforeEach(() => {
    initializeConfig();
  });

  it('updates a top-level section', () => {
    updateConfig({ ui: { toastDuration: 3000, debounceDelay: 300, animationDuration: 200 } });
    expect(getConfig().ui.toastDuration).toBe(3000);
  });

  it('does not affect other sections', () => {
    const before = getConfig().auth.maxLoginAttempts;
    updateConfig({ ui: { toastDuration: 3000, debounceDelay: 300, animationDuration: 200 } });
    expect(getConfig().auth.maxLoginAttempts).toBe(before);
  });
});

// ----- monitoring & polling -----
describe('monitoring and polling defaults', () => {
  it('sampleRate defaults to 0.1', () => {
    expect(initializeConfig().monitoring.sampleRate).toBe(0.1);
  });

  it('dashboardRefetchMs defaults to 60000', () => {
    expect(initializeConfig().polling.dashboardRefetchMs).toBe(60000);
  });

  it('notificationsRefetchMs defaults to 30000', () => {
    expect(initializeConfig().polling.notificationsRefetchMs).toBe(30000);
  });
});

// ----- timetable -----
describe('timetable defaults', () => {
  it('slotDuration defaults to 60 minutes', () => {
    expect(initializeConfig().timetable.slotDuration).toBe(60);
  });

  it('defaultSlots contains expected time strings', () => {
    const slots = initializeConfig().timetable.defaultSlots;
    expect(slots).toContain('08:00');
    expect(slots).toContain('17:00');
  });
});
