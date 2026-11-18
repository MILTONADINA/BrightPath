import { Readable } from 'stream';
import { StreamableFile } from '@nestjs/common';
import { admitEffectOnFence, boundedStreamable } from './release-authority-fence.helper';

const admission = {
  target_key: 'target-1',
  manifest_digest: 'digest-1',
  generation: 2n,
  operation_id: 'op-1',
  stream_bound: null,
};

describe('release authority fence', () => {
  it('does nothing when the request was not admitted', async () => {
    const query = jest.fn();
    await expect(admitEffectOnFence({ $queryRaw: query } as never, undefined)).resolves.toBeUndefined();
    expect(query).not.toHaveBeenCalled();
  });

  it('refuses an effect when the fence generation moved', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ generation: 1n }]) };
    await expect(admitEffectOnFence(tx as never, admission)).rejects.toThrow();
  });

  it('allows an effect while the admitted generation is still current', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ generation: 2n }]) };
    await expect(admitEffectOnFence(tx as never, admission)).resolves.toBeUndefined();
  });

  it('aborts a stream once it passes the declared byte ceiling', async () => {
    const file = new StreamableFile(Readable.from([Buffer.from('abcdef')]));
    const bounded = boundedStreamable(file, { max_bytes: 3, chunk_bytes: 8 });
    await expect(new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      bounded.getStream().on('data', (c) => chunks.push(c));
      bounded.getStream().on('error', reject);
      bounded.getStream().on('end', () => resolve(Buffer.concat(chunks).toString()));
    })).rejects.toThrow('RELEASE_AUTHORITY_STREAM_BOUND_EXCEEDED');
  });
});
