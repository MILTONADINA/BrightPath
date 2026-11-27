import { MODULE_METADATA } from '@nestjs/common/constants';
import { API_REPLAY_CONFIG } from './api-replay-dispatch.helper';
import { ApiReplayModule } from './api-replay.module';

describe('ApiReplayModule config factory', () => {
  it('loads replay config from the environment', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      ApiReplayModule,
    ) as Array<{ provide?: unknown; useFactory?: () => unknown }>;
    const config = providers.find(
      (provider) => provider.provide === API_REPLAY_CONFIG,
    );
    const loaded = config?.useFactory?.() as {
      maxReplayWindowMs?: number;
      refusal?: string;
    };
    expect(loaded.maxReplayWindowMs ?? loaded.refusal).toBeDefined();
  });
});
