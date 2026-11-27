import { Readable } from 'stream';
import { StreamableFile } from '@nestjs/common';
import {
  admitEffectOnFence,
  boundedStreamable,
} from './release-authority-fence.helper';

const admission = {
  target_key: 'target-1',
  manifest_digest: 'digest-1',
  generation: 2n,
  operation_id: 'op-1',
  stream_bound: null,
};

describe('release authority fence', () => {
  it('refuses an effect when the request was not admitted', async () => {
    const query = jest.fn();
    await expect(
      admitEffectOnFence({ $queryRaw: query } as never, undefined),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });

  it('refuses an effect when the fence generation moved', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ generation: 1n }]) };
    await expect(admitEffectOnFence(tx as never, admission)).rejects.toThrow();
  });

  it('allows an effect while the admitted generation is still current', async () => {
    const tx = { $queryRaw: jest.fn().mockResolvedValue([{ generation: 2n }]) };
    await expect(
      admitEffectOnFence(tx as never, admission),
    ).resolves.toBeUndefined();
  });

  it('aborts a stream once it passes the declared byte ceiling', async () => {
    const file = new StreamableFile(Readable.from([Buffer.from('abcdef')]));
    const bounded = boundedStreamable(file, { max_bytes: 3, chunk_bytes: 8 });
    await expect(
      new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        bounded.getStream().on('data', (c) => chunks.push(c));
        bounded.getStream().on('error', reject);
        bounded
          .getStream()
          .on('end', () => resolve(Buffer.concat(chunks).toString()));
      }),
    ).rejects.toThrow('RELEASE_AUTHORITY_STREAM_BOUND_EXCEEDED');
  });

  it('passes a stream that stays inside the byte ceiling', async () => {
    const file = new StreamableFile(Readable.from([Buffer.from('ab')]));
    const bounded = boundedStreamable(file, { max_bytes: 8, chunk_bytes: 4 });
    const text = await new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      const stream = bounded.getStream();
      stream.on('data', (c) => chunks.push(c));
      stream.on('error', reject);
      stream.on('end', () => resolve(Buffer.concat(chunks).toString()));
    });
    expect(text).toBe('ab');
  });

  it.each([
    { max_bytes: 0, chunk_bytes: 4 },
    { max_bytes: 8, chunk_bytes: 0 },
    { max_bytes: NaN, chunk_bytes: 4 },
    { max_bytes: 8, chunk_bytes: 1.5 },
  ])('refuses invalid stream bounds and cancels upstream %p', (bound) => {
    const source = new Readable({ read() {} });
    expect(() =>
      boundedStreamable(new StreamableFile(source), bound),
    ).toThrow();
    expect(source.destroyed).toBe(true);
  });

  it('cancels upstream when the downstream consumer disconnects', async () => {
    const source = new Readable({ read() {} });
    const bounded = boundedStreamable(new StreamableFile(source), {
      max_bytes: 8,
      chunk_bytes: 4,
    });
    const closed = new Promise<void>((resolve) =>
      bounded.getStream().on('close', resolve),
    );
    bounded.getStream().destroy();
    await closed;
    expect(source.destroyed).toBe(true);
  });

  it('destroys the limiter when the source stream errors', async () => {
    const source = new Readable({ read() {} });
    const file = new StreamableFile(source);
    const bounded = boundedStreamable(file, { max_bytes: 8, chunk_bytes: 4 });
    const failed = new Promise((_resolve, reject) => {
      bounded.getStream().on('error', reject);
    });
    source.destroy(new Error('source-down'));
    await expect(failed).rejects.toThrow('source-down');
  });
});
