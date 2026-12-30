import { UnauthorizedException } from '@nestjs/common';
import { IdentityLinkController } from './identity-link.controller';

describe('IdentityLinkController', () => {
  const authz = { forRequest: jest.fn().mockResolvedValue('snap') };
  const links = {
    link: jest.fn().mockResolvedValue('linked'),
    unlink: jest.fn().mockResolvedValue('unlinked'),
  };
  const repair = { split: jest.fn().mockResolvedValue('split') };
  const ctl = new IdentityLinkController(
    authz as never,
    links as never,
    repair as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('builds the snapshot from the provider session assurance with no leaf school', async () => {
    const aal2 = { user: { sub: 'u-1', aal: 'aal2' } } as never;
    await expect(ctl.link(aal2, { provider: 'google' } as never)).resolves.toBe(
      'linked',
    );
    expect(authz.forRequest).toHaveBeenCalledWith(aal2, {
      subjectId: 'u-1',
      assurance: 'aal2',
      leafSchoolId: null,
    });
    expect(links.link).toHaveBeenCalledWith('snap', { provider: 'google' });

    const claimed = { user: { sub: 'u-1', aal: 'AAL2' } } as never;
    await ctl.unlink(claimed, {} as never);
    expect(authz.forRequest).toHaveBeenLastCalledWith(
      claimed,
      expect.objectContaining({ assurance: 'aal1' }),
    );
    expect(links.unlink).toHaveBeenCalledWith('snap', {});

    await expect(
      ctl.split({ user: { sub: 'u-1' } } as never, 'id-1', {} as never),
    ).resolves.toBe('split');
    expect(repair.split).toHaveBeenCalledWith('snap', 'id-1', {});
  });

  it('fails closed without an actor subject', async () => {
    await expect(
      ctl.link({ user: {} } as never, {} as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(authz.forRequest).not.toHaveBeenCalled();
    expect(links.link).not.toHaveBeenCalled();
  });
});
