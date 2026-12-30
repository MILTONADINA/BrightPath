import { MODULE_METADATA } from '@nestjs/common/constants';
import { API_REPLAY_CONFIG } from './api-replay-dispatch.helper';
import { ApiReplayModule } from './api-replay.module';
import {
  API_REPLAY_RETENTION_ENV,
  API_REPLAY_WINDOW_ENV,
  loadApiReplayConfig,
} from './api-replay-window.config';

describe('ApiReplayModule config factory', () => {
  const factory = () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      ApiReplayModule,
    ) as Array<{ provide?: unknown; useFactory?: () => unknown }>;
    const config = providers.find(
      (provider) => provider.provide === API_REPLAY_CONFIG,
    );
    if (!config?.useFactory)
      throw new Error('API_REPLAY_CONFIG has no factory');
    return config.useFactory;
  };
  const saved = {
    window: process.env[API_REPLAY_WINDOW_ENV],
    retention: process.env[API_REPLAY_RETENTION_ENV],
  };
  const restore = (name: string, value: string | undefined) => {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  };
  afterEach(() => {
    restore(API_REPLAY_WINDOW_ENV, saved.window);
    restore(API_REPLAY_RETENTION_ENV, saved.retention);
  });

  it('loads replay config from the environment', () => {
    process.env[API_REPLAY_WINDOW_ENV] = 'not-a-duration';
    expect(factory()()).toEqual({ refusal: 'WINDOW_INVALID' });
    expect(factory()()).toEqual(loadApiReplayConfig(process.env));
  });

  it('fails closed when no retention is configured', () => {
    delete process.env[API_REPLAY_WINDOW_ENV];
    delete process.env[API_REPLAY_RETENTION_ENV];
    expect(factory()()).toEqual(
      expect.objectContaining({ refusal: 'RETENTION_NOT_CONFIGURED' }),
    );
  });
});
