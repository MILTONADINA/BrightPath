import { StreamableFile } from '@nestjs/common';
import { RightsCaseExportController } from './rights-case-export.controller';

jest.mock('./privacy-actor.helper', () => ({
  privacyActor: jest.fn((user: { id: string }) => ({
    tenantId: 't1',
    userId: user.id,
  })),
}));

const user = { id: 'u1' } as never;
const req = {} as never;
const ID = '33333333-3333-4333-8333-333333333333';

function setup() {
  const exportsSvc = {
    prepare: jest.fn().mockResolvedValue({ manifest: true }),
    issue: jest.fn().mockResolvedValue({ capability: 'cap' }),
  };
  const delivery = { redeem: jest.fn() };
  return {
    exportsSvc,
    delivery,
    ctl: new RightsCaseExportController(exportsSvc as never, delivery as never),
  };
}

describe('RightsCaseExportController', () => {
  it('prepare and issue delegate under the derived actor with the case id and body', async () => {
    const { ctl, exportsSvc } = setup();
    const dto = { marker: 'dto' } as never;
    await expect(ctl.prepare(user, req, ID, dto)).resolves.toEqual({
      manifest: true,
    });
    expect(exportsSvc.prepare).toHaveBeenCalledWith(
      { tenantId: 't1', userId: 'u1' },
      ID,
      dto,
    );
    await expect(ctl.issue(user, req, ID, dto)).resolves.toEqual({
      capability: 'cap',
    });
    expect(exportsSvc.issue).toHaveBeenCalledWith(
      { tenantId: 't1', userId: 'u1' },
      ID,
      dto,
    );
  });

  it('redeem streams the delivered bytes as an attachment named by the digest prefix', async () => {
    const { ctl, delivery } = setup();
    const bytes = Buffer.from('{"a":1}');
    delivery.redeem.mockResolvedValue({
      bytes,
      digest: 'abcdef0123456789ffff',
    });
    const dto = { marker: 'dto' } as never;
    const out = await ctl.redeem(user, req, dto);
    expect(delivery.redeem).toHaveBeenCalledWith(
      { tenantId: 't1', userId: 'u1' },
      dto,
    );
    expect(out).toBeInstanceOf(StreamableFile);
    expect(out.getHeaders().disposition).toContain(
      'rights-export-abcdef0123456789.json',
    );
  });

  it('redeem propagates a refusal without producing a file', async () => {
    const { ctl, delivery } = setup();
    delivery.redeem.mockRejectedValue(new Error('refused'));
    await expect(ctl.redeem(user, req, {} as never)).rejects.toThrow('refused');
  });
});
