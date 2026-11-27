import { BadRequestException } from '@nestjs/common';
import { SecurityKeysSupplyChainController } from './security-keys-supply-chain.controller';

describe('SecurityKeysSupplyChainController', () => {
  const versions = { list: jest.fn().mockResolvedValue('page') };
  const rotations = {
    request: jest.fn().mockResolvedValue('requested'),
    approve: jest.fn().mockResolvedValue('approved'),
  };
  const evidence = { latest: jest.fn().mockResolvedValue('evidence') };
  const ctl = new SecurityKeysSupplyChainController(
    versions as never,
    rotations as never,
    evidence as never,
  );
  const req = { user: { sub: 'op' } } as never;

  beforeEach(() => jest.clearAllMocks());

  it('delegates reads with the request and query', async () => {
    await expect(ctl.listKeys(req, { limit: 5 } as never)).resolves.toBe(
      'page',
    );
    expect(versions.list).toHaveBeenCalledWith(req, { limit: 5 });
    await expect(ctl.releaseEvidence(req, {} as never)).resolves.toBe(
      'evidence',
    );
    expect(evidence.latest).toHaveBeenCalledWith(req, {});
  });

  it('requires an idempotency key before any rotation write', async () => {
    const dto = { reason: 'x' } as never;
    expect(() => ctl.requestRotation(req, dto)).toThrow(BadRequestException);
    expect(() => ctl.approveRotation(req, 'id', dto, '   ')).toThrow(
      BadRequestException,
    );
    expect(rotations.request).not.toHaveBeenCalled();
    expect(rotations.approve).not.toHaveBeenCalled();
    await expect(ctl.requestRotation(req, dto, 'key-12345')).resolves.toBe(
      'requested',
    );
    await expect(
      ctl.approveRotation(req, 'id', dto, 'key-12345'),
    ).resolves.toBe('approved');
    expect(rotations.request).toHaveBeenCalledWith(req, dto);
    expect(rotations.approve).toHaveBeenCalledWith(req, 'id', dto);
  });
});
