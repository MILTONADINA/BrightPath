import { UxJourneysCapabilitiesController } from './ux-journeys-capabilities.controller';
import { uxJourneysActorOf } from './ux-journeys-actor.helper';

jest.mock('./ux-journeys-actor.helper', () => ({
  uxJourneysActorOf: jest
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
    expect(uxJourneysActorOf).toHaveBeenCalledWith(req);
    expect(capabilities.project).toHaveBeenCalledWith(
      'tenant-1',
      'user-1',
      query,
    );
  });
});
