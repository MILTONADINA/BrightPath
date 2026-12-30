import { FilesStorageService } from './files-storage.service';

function service(createSignedUrl: jest.Mock) {
  const supabase: any = {
    getClient: () => ({
      storage: { from: jest.fn().mockReturnValue({ createSignedUrl }) },
    }),
  };
  return new FilesStorageService(supabase, {} as any);
}

describe('FilesStorageService.getSignedDownloadUrl degrades to no link', () => {
  it('returns the signed url on success', async () => {
    const csu = jest
      .fn()
      .mockResolvedValue({ data: { signedUrl: 'https://s' }, error: null });
    await expect(
      service(csu).getSignedDownloadUrl('p', 'a.pdf', 'document'),
    ).resolves.toBe('https://s');
    expect(csu.mock.calls[0][0]).toBe('p');
  });

  it('returns undefined when the provider resolves with an error', async () => {
    const csu = jest
      .fn()
      .mockResolvedValue({ data: null, error: { message: 'denied' } });
    await expect(
      service(csu).getSignedDownloadUrl('p', 'a.pdf', 'document'),
    ).resolves.toBeUndefined();
  });

  it('returns undefined when no url is returned', async () => {
    const csu = jest.fn().mockResolvedValue({ data: {}, error: null });
    await expect(
      service(csu).getSignedDownloadUrl('p'),
    ).resolves.toBeUndefined();
  });

  it('returns undefined when the storage call throws', async () => {
    const csu = jest.fn().mockRejectedValue(new Error('network'));
    await expect(
      service(csu).getSignedDownloadUrl('p'),
    ).resolves.toBeUndefined();
  });
});
