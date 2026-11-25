import { StreamableFile, type ExecutionContext } from '@nestjs/common';
import { Readable } from 'stream';
import { lastValueFrom, of, throwError, type Observable } from 'rxjs';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { RELEASE_AUTHORITY_ADMISSION } from './release-authority-gate.helper';
import { admitEffectOnFence } from './release-authority-fence.helper';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';

function fixture() {
  let generation = 1n;
  const admission = {
    target_key: 'target',
    manifest_digest: 'manifest',
    generation: 1n,
    operation_id: 'operation',
    stream_bound: { max_bytes: 16, chunk_bytes: 4 },
  };
  const request = { [RELEASE_AUTHORITY_ADMISSION]: admission };
  const gate = {
    completeAdmission: jest.fn().mockResolvedValue(undefined),
    isSafeMethod: () => true,
    recheckBeforeFirstByte: jest.fn(async () => {
      if (generation !== admission.generation)
        throw new Error('FENCE_ADVANCED');
    }),
    deny: jest.fn((reason: string): never => {
      throw new Error(reason);
    }),
  };
  class Controller {
    handler() {}
  }
  const context = {
    getType: () => 'http',
    getClass: () => Controller,
    getHandler: () => Controller.prototype.handler,
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
  const interceptor = new ReleaseAuthorityFenceInterceptor(
    gate as ReleaseAuthorityGate,
  );
  const runHandler = (handle: () => Observable<unknown>) =>
    lastValueFrom(interceptor.intercept(context, { handle }));
  return {
    admission,
    gate,
    context,
    Controller,
    revoke: () => {
      generation++;
    },
    runHandler,
    run: (value: unknown) =>
      lastValueFrom(
        interceptor.intercept(context, { handle: () => of(value) }),
      ),
  };
}

describe('ADR-007 response and transaction fencing', () => {
  it('rejects missing and unresolved effect admission before querying', async () => {
    const query = jest.fn();
    await expect(
      admitEffectOnFence({ $queryRaw: query } as never, undefined),
    ).rejects.toThrow();
    await expect(
      admitEffectOnFence({ $queryRaw: query } as never, {
        ...fixture().admission,
        manifest_digest: null,
      }),
    ).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('rejects an absent shared fence', async () => {
    await expect(
      admitEffectOnFence(
        { $queryRaw: jest.fn().mockResolvedValue([]) } as never,
        fixture().admission,
      ),
    ).rejects.toThrow();
  });
  it.each([
    { target_key: '' },
    { manifest_digest: '' },
    { operation_id: '' },
    { generation: -1n },
  ])(
    'rejects malformed effect authority %p before querying',
    async (override) => {
      const query = jest.fn();
      await expect(
        admitEffectOnFence({ $queryRaw: query } as never, {
          ...fixture().admission,
          ...override,
        }),
      ).rejects.toThrow();
      expect(query).not.toHaveBeenCalled();
    },
  );
  it('holds the shared transaction fence for the exact admitted target', async () => {
    const query = jest.fn().mockResolvedValue([{ generation: 1n }]);
    await admitEffectOnFence(
      { $queryRaw: query } as never,
      fixture().admission,
    );
    const [sql, target] = query.mock.calls[0];
    expect(sql.join('?')).toContain('FOR SHARE');
    expect(target).toBe('target');
  });
  it('checks the shared fence after serialization, not before it', async () => {
    const f = fixture();
    await expect(
      f.run({
        toJSON() {
          f.revoke();
          return 'secret';
        },
      }),
    ).rejects.toThrow('FENCE_ADVANCED');
  });
  it('freezes JSON encoding exactly once before checking', async () => {
    const f = fixture();
    const toJSON = jest.fn(() => 'secret');
    const file = (await f.run({ toJSON })) as StreamableFile;
    const chunks: Buffer[] = [];
    for await (const chunk of file.getStream()) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString()).toBe('"secret"');
    expect(toJSON).toHaveBeenCalledTimes(1);
    expect(f.gate.recheckBeforeFirstByte).toHaveBeenCalledTimes(1);
  });
  it('counts encoded UTF-8 bytes rather than characters', async () => {
    await expect(fixture().run('é'.repeat(9))).rejects.toThrow(
      'RESPONSE_BOUND_EXCEEDED',
    );
  });
  it('refuses missing measured response bounds', async () => {
    const f = fixture();
    f.admission.stream_bound.max_bytes = 0;
    await expect(f.run('data')).rejects.toThrow('RESPONSE_UNBOUNDED');
  });
  it('discards results queried under a generation revoked before release', async () => {
    const f = fixture();
    f.revoke();
    await expect(f.run('secret')).rejects.toThrow('FENCE_ADVANCED');
  });
  it('denies raw response handlers before execution', async () => {
    const f = fixture();
    Reflect.defineMetadata(
      '__routeArguments__',
      { '1:0': {} },
      f.Controller,
      'handler',
    );
    await expect(f.run('data')).rejects.toThrow('RAW_RESPONSE_UNFENCED');
  });
  it('cancels upstream when the profile has no measured stream interval', async () => {
    const source = Readable.from(['secret']);
    await expect(fixture().run(new StreamableFile(source))).rejects.toThrow(
      'STREAM_INTERVAL_UNDECLARED',
    );
    expect(source.destroyed).toBe(true);
  });
  it('rethrows a stage-two refusal as-is instead of relabelling it COHORT_UNRESOLVED', async () => {
    const f = fixture();
    const refusal = releaseAuthorityUnavailable();
    f.gate.completeAdmission.mockRejectedValueOnce(refusal);
    await expect(f.run('secret')).rejects.toBe(refusal);
    expect(f.gate.recheckBeforeFirstByte).not.toHaveBeenCalled();
    expect(f.gate.deny).not.toHaveBeenCalled();
  });
  it('rechecks a handler error after admission: an advanced fence still denies', async () => {
    const f = fixture();
    f.revoke();
    await expect(
      f.runHandler(() => throwError(() => new Error('handler failed'))),
    ).rejects.toThrow('FENCE_ADVANCED');
    expect(f.gate.recheckBeforeFirstByte).toHaveBeenCalledTimes(1);
  });
  it('rethrows a handler error unchanged when the fence did not advance', async () => {
    const f = fixture();
    const handlerError = new Error('handler failed');
    await expect(
      f.runHandler(() => throwError(() => handlerError)),
    ).rejects.toBe(handlerError);
    expect(f.gate.recheckBeforeFirstByte).toHaveBeenCalledTimes(1);
  });
});
