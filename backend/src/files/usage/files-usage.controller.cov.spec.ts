import { StreamableFile } from '@nestjs/common';
import { FilesUsageController, filesUseCaller } from './files-usage.controller';

const T = '11111111-1111-4111-8111-111111111111';
const U = '22222222-2222-4222-8222-222222222222';
const ID = '44444444-4444-4444-8444-444444444444';
const req: any = { user: { tenant_id: T, sub: U } };
const caller = { tenantId: T, userId: U };

describe('FilesUsageController', () => {
  const mk = () => {
    const attachService = {
      attach: jest.fn().mockResolvedValue({ id: 'att' }),
    };
    const readService = {
      envelope: jest.fn().mockResolvedValue({ mode: 'PROXY' }),
      chunk: jest.fn().mockResolvedValue({
        bytes: Buffer.from('abc'),
        chunk: 2,
        start: 10,
        endInclusive: 12,
        totalBytes: 30,
        objectVersion: 'v1',
      }),
    };
    return {
      attachService,
      readService,
      ctl: new FilesUsageController(attachService as any, readService as any),
    };
  };

  it('filesUseCaller takes tenant and user from the verified principal only', () => {
    expect(filesUseCaller(req)).toEqual(caller);
    expect(() => filesUseCaller({ user: {} } as any)).toThrow();
  });

  it('attach passes the id, dto and caller to the attach service', async () => {
    const { ctl, attachService } = mk();
    const dto: any = { purpose: 'p' };
    await expect(ctl.attach(ID, dto, req)).resolves.toEqual({ id: 'att' });
    expect(attachService.attach).toHaveBeenCalledWith(ID, dto, caller);
  });

  it('read without chunk returns the envelope and sets no chunk headers', async () => {
    const { ctl, readService } = mk();
    const res: any = { setHeader: jest.fn() };
    await expect(
      ctl.read(ID, { variant: 'original' } as any, req, res),
    ).resolves.toEqual({ mode: 'PROXY' });
    expect(readService.envelope).toHaveBeenCalledWith(
      ID,
      { variant: 'original' },
      caller,
    );
    expect(res.setHeader).not.toHaveBeenCalled();
  });

  it('read with a chunk streams re-authorized bytes with range headers and a server-assigned filename', async () => {
    const { ctl, readService } = mk();
    const res: any = { setHeader: jest.fn() };
    const query: any = { variant: 'original', chunk: 2, version: 'v1' };
    const out = await ctl.read(ID, query, req, res);
    expect(readService.chunk).toHaveBeenCalledWith(ID, query, caller);
    expect(out).toBeInstanceOf(StreamableFile);
    const headers = Object.fromEntries(res.setHeader.mock.calls);
    expect(headers).toMatchObject({
      'X-BrightPath-Object-Version': 'v1',
      'X-BrightPath-Chunk': '2',
      'X-BrightPath-Chunk-Range': '10-12/30',
      'X-BrightPath-Next-Check': 'next-chunk-request',
    });
    expect((out as StreamableFile).getHeaders().disposition).toContain(
      `${ID}.part2`,
    );
  });
});
