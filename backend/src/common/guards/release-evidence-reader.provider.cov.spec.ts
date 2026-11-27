import { ReleaseEvidenceReaderProvider } from './release-evidence-reader.provider';

describe('release evidence reader refresh timer', () => {
  it('schedules a refresh when the module starts', async () => {
    jest.useFakeTimers();
    const refresh = jest.fn().mockResolvedValue(undefined);
    const provider = new ReleaseEvidenceReaderProvider({} as never);
    jest.spyOn(provider, 'refresh').mockImplementation(refresh);
    await provider.onModuleInit();
    jest.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalled();
    provider.onModuleDestroy();
    jest.useRealTimers();
  });
});
