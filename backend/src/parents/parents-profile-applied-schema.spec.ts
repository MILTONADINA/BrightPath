import { ParentsProfileService } from './parents-profile.service';

describe('parent profile applied-schema projection', () => {
  it('does not select the unapplied profiles.school_id column', async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'user-1' });
    const service = new ParentsProfileService({
      profiles: { findFirst },
    } as never);

    await service.getUserProfile('tenant-1', 'user-1');

    const args = findFirst.mock.calls[0][0];
    expect(args.where).toEqual({ id: 'user-1', tenant_id: 'tenant-1' });
    expect(args.select).toEqual({
      id: true,
      full_name: true,
      email: true,
      phone: true,
      avatar_url: true,
      tenant_id: true,
      organization_id: true,
    });
    expect(args.select).not.toHaveProperty('school_id');
  });
});
