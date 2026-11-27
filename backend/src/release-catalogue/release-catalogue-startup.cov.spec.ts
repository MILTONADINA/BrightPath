import 'reflect-metadata';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { ReleaseCatalogueStartupService } from './release-catalogue-startup.service';
import { assertReleaseSignals } from '../release-control/release-signals-startup.helper';

jest.mock('../release-control/release-signals-startup.helper', () => ({
  assertReleaseSignals: jest.fn(),
}));

function service(wrappers: unknown[]) {
  const discovery = {
    getControllers: () => wrappers,
  } as unknown as DiscoveryService;
  return new ReleaseCatalogueStartupService(
    discovery,
    new MetadataScanner(),
    [],
    ['backend'],
  );
}

describe('ReleaseCatalogueStartupService bootstrap', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
    jest.clearAllMocks();
  });

  it('asserts release signals then checks totality, exposing the report', () => {
    process.env.NODE_ENV = 'test';
    const svc = service([]);
    expect(svc.report()).toBeNull();
    svc.onApplicationBootstrap();
    expect(assertReleaseSignals).toHaveBeenCalledTimes(1);
    expect(svc.report()).toMatchObject({ compiled_count: 0, entry_count: 0 });
  });

  it('fails startup before totality when a release signal is incomplete', () => {
    (assertReleaseSignals as jest.Mock).mockImplementationOnce(() => {
      throw new Error('SIGNAL_NO_OWNER');
    });
    const svc = service([]);
    expect(() => svc.onApplicationBootstrap()).toThrow('SIGNAL_NO_OWNER');
    expect(svc.report()).toBeNull();
  });

  it('skips discovered wrappers that have no metatype or instance', () => {
    const svc = service([
      { metatype: null, instance: {} },
      { metatype: class A {}, instance: null },
    ]);
    expect(svc.check({ NODE_ENV: 'test' })).toMatchObject({
      compiled_count: 0,
    });
  });
});
