import { UxJourneysCapabilitiesController } from './ux-journeys-capabilities.controller';
import { uxJourneysViewerOf } from './ux-journeys-actor.helper';

jest.mock('./ux-journeys-actor.helper', () => ({
  uxJourneysViewerOf: jest
    .fn()
    .mockReturnValue({ tenantId: 'tenant-1', userId: 'user-1' }),
}));

describe('UxJourneysCapabilitiesController', () => {
  it('projects the signed principal for the requested surface', async () => {
    const capabilities = {
      project: jest.fn().mockResolvedValue({ operations: [] }),
    };
    const controller = new UxJourneysCapabilitiesController(
      capabilities as never,
    );
    const query = { surface: 'portal' };
    const req = { user: { sub: 'user-1' } };
    await expect(
      controller.project(query as never, req as never),
    ).resolves.toEqual({ operations: [] });
    expect(uxJourneysViewerOf).toHaveBeenCalledWith(req);
    expect(capabilities.project).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      query,
      null,
      { ownSession: true },
    );
  });

  it('BP-GRANT-ISSUE-001 operator scope: a tenant-less principal reaches the PLATFORM-scope projection', async () => {
    (uxJourneysViewerOf as jest.Mock).mockReturnValueOnce({
      tenantId: null,
      userId: 'operator-1',
    });
    const capabilities = {
      project: jest.fn().mockResolvedValue({ operations: [] }),
    };
    const controller = new UxJourneysCapabilitiesController(
      capabilities as never,
    );
    const query = { surface: 'portal' };
    await controller.project(
      query as never,
      {
        user: { sub: 'operator-1' },
      } as never,
    );
    expect(capabilities.project).toHaveBeenCalledWith(
      null,
      'operator-1',
      query,
    );
  });
});
